import { config } from '../config.js';
import { badRequest, notFound, tooMany } from '../errors.js';

const MAX_PHOTOS = 8; // per lane
const MAX_BYTES = 400 * 1024; // after the browser has shrunk the picture (it aims for about 100 KB)

/** The first bytes of a real image file. A file that only CLAIMS to be an image is refused. */
function sniff(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes.subarray(0, 4).toString('latin1') === '\x89PNG') return 'image/png';
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

/** data URL -> { mime, bytes }, refusing anything that is not a small real picture */
function decode(dataUrl) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw badRequest('PHOTO_INVALID', 'Send a JPEG, PNG or WebP picture');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length === 0 || bytes.length > MAX_BYTES) throw badRequest('PHOTO_TOO_BIG', `The picture must be under ${MAX_BYTES / 1024} KB (the page shrinks it for you)`);
  const mime = sniff(bytes);
  if (!mime) throw badRequest('PHOTO_INVALID', 'That file is not a real picture');
  return { mime, bytes };
}

const surveyDto = (s) => ({
  surveyedAt: s.surveyedAt.toISOString(), surveyor: s.surveyor, widthM: s.widthM, lit: s.lit, noParkingSign: s.noParkingSign,
  fitsCar: s.fitsCar, fitsBike: s.fitsBike, entranceNote: s.entranceNote, notes: s.notes,
});

/**
 * Field survey: the team walks a lane, measures it, photographs it, and fills a short checklist.
 * Drivers then see "Field verified", the photos and the width. A lane with a no-parking sign is never marked as OK.
 */
export function createSurveysService({ repos, clock }) {
  const photoDto = (p) => ({ id: p.id, kind: p.kind, createdAt: p.createdAt.toISOString() });

  async function requireLane(laneId) {
    const lane = await repos.catalog.findLane(laneId);
    if (!lane) throw notFound('LANE_NOT_FOUND', `No lane ${laneId}`);
    return lane;
  }

  return {
    /** Public: what drivers see about a lane. */
    async get(laneId) {
      await requireLane(laneId);
      const [survey, photos] = await Promise.all([repos.surveys.find(laneId), repos.surveys.listPhotos(laneId)]);
      return { laneId, surveyed: !!survey, survey: survey ? surveyDto(survey) : null, photos: photos.map(photoDto) };
    },

    /** Admin: save the checklist (and fix the lane's map position from the surveyor's GPS if given). */
    async save(laneId, input) {
      await requireLane(laneId);
      if (input.noParkingSign && (input.fitsCar || input.fitsBike)) {
        throw badRequest('SURVEY_CONFLICT', 'A lane with a no-parking sign cannot be marked as fitting vehicles. Untick the sign or both vehicle boxes.');
      }
      if (input.lat !== undefined && input.lng !== undefined) await repos.catalog.setLaneLocation(laneId, input.lat, input.lng);
      await repos.surveys.save({
        laneId, surveyedAt: clock(), surveyor: input.surveyor, widthM: input.widthM ?? null, lit: input.lit,
        noParkingSign: input.noParkingSign, fitsCar: input.fitsCar, fitsBike: input.fitsBike, entranceNote: input.entranceNote ?? '', notes: input.notes ?? '',
      });
      return this.get(laneId);
    },

    /** Admin: add a photo. `dataUrl` is what a browser canvas gives: data:image/jpeg;base64,.... */
    async addPhoto(laneId, { kind, dataUrl }) {
      await requireLane(laneId);
      const { mime, bytes } = decode(dataUrl);
      if ((await repos.surveys.countPhotos(laneId)) >= MAX_PHOTOS) throw badRequest('PHOTO_LIMIT', `A lane can have ${MAX_PHOTOS} photos. Delete one first.`);
      return photoDto(await repos.surveys.addPhoto({ laneId, kind, mime, bytes }));
    },

    /**
     * Anyone: suggest a photo of a lane. It stays hidden until the team approves it.
     * Limits stop one phone filling the database: 3 waiting photos per phone per day, 10 waiting per lane.
     */
    async suggestPhoto(laneId, deviceId, { kind, dataUrl }) {
      await requireLane(laneId);
      const { mime, bytes } = decode(dataUrl);
      const since = new Date(clock().getTime() - 24 * 60 * 60 * 1000);
      if ((await repos.surveys.countPendingByDevice(deviceId, since)) >= config.rules.maxPendingPhotosPerDevice) {
        throw tooMany('PHOTO_RATE', 'Thanks! You already have photos waiting for review. Please try again tomorrow.');
      }
      if ((await repos.surveys.countPendingByLane(laneId)) >= config.rules.maxPendingPhotosPerLane) throw tooMany('PHOTO_QUEUE_FULL', 'This lane already has photos waiting for review. Please try again later.');
      await repos.surveys.addPhoto({ laneId, kind, mime, bytes, status: 'pending', submittedBy: deviceId });
      return { ok: true, status: 'pending' };
    },

    /** Admin: the review queue. */
    async pending() {
      const rows = await repos.surveys.listPending();
      const lanes = new Map();
      for (const p of rows) if (!lanes.has(p.laneId)) lanes.set(p.laneId, await repos.catalog.findLane(p.laneId));
      return rows.map((p) => ({ ...photoDto(p), laneId: p.laneId, laneName: lanes.get(p.laneId)?.name ?? p.laneId }));
    },

    async approvePhoto(id) {
      const found = await repos.surveys.photoData(id);
      if (!found) throw notFound('PHOTO_NOT_FOUND', 'No such photo');
      const photo = await repos.surveys.approvePhoto(id);
      if ((await repos.surveys.countPhotos(photo.laneId)) > MAX_PHOTOS) {
        await repos.surveys.deletePhoto(id);
        throw badRequest('PHOTO_LIMIT', `A lane can have ${MAX_PHOTOS} photos. Delete one first.`);
      }
      return photoDto(photo);
    },

    async deletePhoto(id) {
      if (!(await repos.surveys.deletePhoto(id))) throw notFound('PHOTO_NOT_FOUND', 'No such photo');
    },

    /** The picture bytes. Public for approved photos; a photo still waiting for review is only for the admin (`allowPending`). */
    async photo(id, { allowPending = false } = {}) {
      const photo = await repos.surveys.photoData(id);
      if (!photo || (photo.status === 'pending' && !allowPending)) throw notFound('PHOTO_NOT_FOUND', 'No such photo');
      return photo;
    },
  };
}

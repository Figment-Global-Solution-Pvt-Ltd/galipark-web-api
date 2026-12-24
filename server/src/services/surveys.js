import { badRequest, notFound } from '../errors.js';

const MAX_PHOTOS = 8; // per lane
const MAX_BYTES = 400 * 1024; // after the browser has shrunk the picture (it aims for about 100 KB)

/** The first bytes of a real image file. A file that only CLAIMS to be an image is refused. */
function sniff(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes.subarray(0, 4).toString('latin1') === '\x89PNG') return 'image/png';
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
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
      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) throw badRequest('PHOTO_INVALID', 'Send a JPEG, PNG or WebP picture');
      const bytes = Buffer.from(match[2], 'base64');
      if (bytes.length === 0 || bytes.length > MAX_BYTES) throw badRequest('PHOTO_TOO_BIG', `The picture must be under ${MAX_BYTES / 1024} KB (the survey page shrinks it for you)`);
      const mime = sniff(bytes);
      if (!mime) throw badRequest('PHOTO_INVALID', 'That file is not a real picture');
      if ((await repos.surveys.countPhotos(laneId)) >= MAX_PHOTOS) throw badRequest('PHOTO_LIMIT', `A lane can have ${MAX_PHOTOS} photos. Delete one first.`);
      return photoDto(await repos.surveys.addPhoto({ laneId, kind, mime, bytes }));
    },

    async deletePhoto(id) {
      if (!(await repos.surveys.deletePhoto(id))) throw notFound('PHOTO_NOT_FOUND', 'No such photo');
    },

    /** Public: the picture bytes. */
    async photo(id) {
      const photo = await repos.surveys.photoData(id);
      if (!photo) throw notFound('PHOTO_NOT_FOUND', 'No such photo');
      return photo;
    },
  };
}

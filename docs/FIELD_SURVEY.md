# Field survey: real lanes, checked on foot, with photos

The demo lanes in the database are **placeholders**. A real pilot needs real lanes that someone has walked, measured and photographed. This is the process and the tool for it. Judges and NMC trust a lane that shows "Field verified" with photos far more than a pin on a map.

## What the tool does

Website > **Admin** > sign in > **Field survey** tab (works on a phone, the camera opens from the buttons):

1. Pick the area and the lane (add a missing real lane first under **Add places**: tap the map where the lane is).
2. Take photos: **Entrance**, **Side view**, **At night**, **Sign board** (up to 8 per lane). They are shrunk on the phone to about 100 KB and stored in the database, no file storage needed.
3. Tap **Use my GPS here** and tick "Move this lane's map pin" if you are standing at the real entrance. This corrects the demo coordinates.
4. Fill the checklist: width, street light, cars/bikes fit, no-parking sign, how to enter, notes. Save.

Drivers then see **Field verified · date**, width, light and the photos on the lane's map popup, the booking page and in the app's map panel. A lane with a no-parking sign cannot be saved as "cars fit" (the server refuses).

## Who, when, how many

- 2 people per lane (one measures and photographs, one watches traffic). 15-20 minutes per lane.
- Target for the pilot: **10-20 lanes** around Sitabuldi, then Dharampeth and Sadar. Start with lanes within 100-200 m of a congested main road.
- Best times: one daytime visit (10 AM-12 PM) for entrance and side photos, one evening visit (7-9 PM) for the night photo and the light check.

## Checklist for every lane

| Check | How | Rule |
|---|---|---|
| Legal | Look for no-parking boards, ask the shopkeepers. Photograph any sign. | A no-parking sign = **do not list** the lane. |
| Width | Pace it or use a measuring tape between kerbs. | Cars: at least 5.5 m usable so traffic still passes. Under that: bikes only. |
| One-way / entry | Which end do you enter from? | Write it in "How to enter". |
| Light | Visit after dark, or ask the nearest shop. | "Not sure" is fine, do not guess "yes". |
| Safety | Dark corner, open drain, blocked end? | Note it. If unsafe, do not list it. |
| Owner | Private lane or compound: get the owner's/host's permission **in writing** (a message is enough). | No permission = no listing. |
| Photos | 4 photos minimum: entrance, side, sign (or "no sign"), night. | Faces and number plates of passers-by should not be the subject. |

## After the survey

1. Add the bays of each lane under **Slots** (Admin > Add places > Add a bay), then **Verify** them.
2. Print the lane's QR boards from **Profile > QR poster studio** (pole board A3, standee A5, bay sticker).
3. Remove or pause demo lanes that nobody walked, so the live map only shows real, checked places.
4. Keep a note (name, date, who) per lane. The survey form stores the surveyor name and date automatically.

## Honest limits

- A survey is a snapshot. Re-walk a lane after roadworks or a complaint.
- Photos are stored in the database. 100 lanes x 4 photos is about 40 MB, fine for the pilot. Include it in backups.
- GPS on a phone is accurate to 5-20 m. The pin is good enough to find the lane, not to measure it.
- Hosting: after deploying this version run `npm run db:schema` once (adds 2 tables, safe to repeat).

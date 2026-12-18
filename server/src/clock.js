// The server's clock. Normally it is the real time. In demo mode the "skip ahead" button moves it forward,
// so reminders, "frees soon" and "time over" can be shown in seconds. Every service reads the time from here.

let offsetMs = 0;

export const clock = () => new Date(Date.now() + offsetMs);

export const clockControl = {
  skip: (minutes) => { offsetMs += minutes * 60 * 1000; },
  reset: () => { offsetMs = 0; },
  get offsetMin() { return Math.round(offsetMs / 60000); },
};

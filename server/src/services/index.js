import { createAdminService } from './admin.js';
import { createDemoService } from './demo.js';
import { createCityService } from './city.js';
import { createKeepersService } from './keepers.js';
import { createHostService } from './host.js';
import { createSessionsService } from './sessions.js';
import { createSlotsService } from './slots.js';
import { createStandsService } from './stands.js';
import { createSurveysService } from './surveys.js';
import { createVehiclesService } from './vehicles.js';

/** Wires services to repositories. `clock` can be replaced in tests to control time. */
export function createServices(repos, clock = () => new Date()) {
  const slots = createSlotsService({ repos, clock });
  const keepers = createKeepersService({ repos, clock });
  return {
    slots,
    vehicles: createVehiclesService({ repos }),
    sessions: createSessionsService({ repos, slotsService: slots, clock }),
    host: createHostService({ repos, slotsService: slots, clock }),
    city: createCityService({ repos, slotsService: slots, clock }),
    keepers,
    stands: createStandsService({ repos, keepers, clock }),
    surveys: createSurveysService({ repos, clock }),
    admin: createAdminService({ repos, slotsService: slots }),
    demo: createDemoService({ repos, slotsService: slots, clock }),
    clock,
  };
}

import { config } from '../config.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { isValidPlate, normalizePlate } from '../lib/plate.js';
import { vehicleDto } from './dto.js';

/** A phone saves up to 4 vehicles, so next time the driver only scans and picks a time. No sign-in. */
export function createVehiclesService({ repos }) {
  return {
    async list(deviceId) {
      return (await repos.vehicles.listByDevice(deviceId)).map(vehicleDto);
    },

    async add(deviceId, { number, nickname, type }) {
      const plate = normalizePlate(number);
      if (!isValidPlate(plate)) throw badRequest('PLATE_INVALID', 'Enter a valid vehicle number, like MH31AB1234');

      const saved = await repos.vehicles.listByDevice(deviceId);
      if (saved.length >= config.rules.maxVehiclesPerDevice) {
        throw conflict('MAX_VEHICLES', `You can save up to ${config.rules.maxVehiclesPerDevice} vehicles`);
      }
      if (saved.some((v) => v.number === plate)) throw conflict('PLATE_DUPLICATE', 'This number is already saved');

      const vehicle = await repos.vehicles.create({ deviceId, number: plate, nickname: nickname?.trim() ?? '', type });
      return vehicleDto(vehicle);
    },

    async remove(deviceId, id) {
      const vehicle = await repos.vehicles.findById(deviceId, id);
      if (!vehicle) throw notFound('VEHICLE_NOT_FOUND', 'Vehicle not found');
      if (await repos.sessions.findActiveByVehicle(id)) throw conflict('VEHICLE_PARKED', 'This vehicle is parked right now');
      await repos.vehicles.remove(deviceId, id);
    },
  };
}

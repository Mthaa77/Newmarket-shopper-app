import { entrancePins } from './map-layout.js';

// Entrance labels and locations come from the centre-published plan.
export const wayfindingPoints = entrancePins.map(pin => ({
  ...pin, title: `Entrance ${pin.label} · ${pin.name}`,
}));

export const wayfindingPoint = id => wayfindingPoints.find(point => point.id === id);

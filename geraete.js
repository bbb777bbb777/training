'use strict';
// Vorhandene Geräte und Gewichte. Hier anpassen, wenn sich etwas ändert
// (z. B. zweite 2,5er-Scheibe: bei [2.5, 1] die 1 auf 2 ändern).
const GEAR = {
  bar: {
    weight: 20,
    // [Scheibe in kg, Anzahl insgesamt]. Beladen wird immer symmetrisch.
    plates: [[25, 4], [20, 4], [15, 4], [10, 4], [5, 4], [2.5, 1], [1, 2], [0.5, 2]],
  },
  dumbbell: { min: 2.5, max: 25, step: 2.5 },   // je Hantel
  // Gewichtsblock: alle Stufen einzeln (kg); Zusatzgewichte: [kg, wie oft maximal]
  cable: { stack: [], extras: [] },
  machine: { stack: [], extras: [] },
};

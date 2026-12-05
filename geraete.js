'use strict';
// Vorhandene Geräte und Gewichte. Hier anpassen, wenn sich etwas ändert
// (z. B. zweite 2,5er-Scheibe: bei [2.5, 1] die 1 auf 2 ändern).
const GEAR = {
  bar: {
    weight: 20,
    // [Scheibe in kg, Anzahl insgesamt]. Beladen wird immer symmetrisch.
    plates: [[25, 4], [20, 4], [15, 4], [10, 4], [5, 4], [2.5, 1], [1, 2], [0.5, 2]],
  },
  dumbbell: { step: 2.5 },   // 2,5 bis 25 kg je Hantel in 2,5er-Schritten
  cable: { step: 0 },        // Gewichtsstufen am Kabelzug (0 = nicht runden)
  machine: { step: 0 },      // Gewichtsstufen am Leg-Curl-Gerät (0 = nicht runden)
};

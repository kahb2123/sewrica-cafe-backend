const UnitOfMeasure = require('../models/UnitOfMeasure');

const DEFAULT_UNITS = [
  { name: 'Piece', abbreviation: 'PIECE', type: 'count', baseUnit: 'piece', conversionFactor: 1 },
  { name: 'Kilogram', abbreviation: 'KG', type: 'weight', baseUnit: 'g', conversionFactor: 1000 },
  { name: 'Gram', abbreviation: 'G', type: 'weight', baseUnit: 'g', conversionFactor: 1 },
  { name: 'Liter', abbreviation: 'LITER', type: 'volume', baseUnit: 'ml', conversionFactor: 1000 },
  { name: 'Milliliter', abbreviation: 'ML', type: 'volume', baseUnit: 'ml', conversionFactor: 1 },
  { name: 'Pack', abbreviation: 'PACK', type: 'count', baseUnit: 'piece', conversionFactor: 1 },
  { name: 'Box', abbreviation: 'BOX', type: 'count', baseUnit: 'piece', conversionFactor: 1 }
];

const seedDefaultUnitsOfMeasure = async () => {
  await UnitOfMeasure.bulkWrite(DEFAULT_UNITS.map(unit => ({
    updateOne: {
      filter: {
        $or: [
          { abbreviation: unit.abbreviation },
          { name: unit.name }
        ]
      },
      update: {
        $setOnInsert: {
          ...unit,
          isSystem: true,
          isActive: true
        }
      },
      upsert: true
    }
  })));
};

module.exports = seedDefaultUnitsOfMeasure;

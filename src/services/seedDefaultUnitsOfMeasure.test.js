const test = require('node:test');
const assert = require('node:assert/strict');
const UnitOfMeasure = require('../models/UnitOfMeasure');
const seedDefaultUnitsOfMeasure = require('./seedDefaultUnitsOfMeasure');

test('seeds a system UOM for every legacy ingredient unit without overwriting existing units', async (t) => {
  const originalBulkWrite = UnitOfMeasure.bulkWrite;
  let operations;
  t.after(() => { UnitOfMeasure.bulkWrite = originalBulkWrite; });
  UnitOfMeasure.bulkWrite = async updates => {
    operations = updates;
    return {};
  };

  await seedDefaultUnitsOfMeasure();

  const abbreviations = operations.map(operation => operation.updateOne.filter.$or[0].abbreviation);
  assert.deepEqual(abbreviations.sort(), ['BOX', 'G', 'KG', 'LITER', 'ML', 'PACK', 'PIECE']);
  for (const operation of operations) {
    assert.ok(operation.updateOne.upsert);
    assert.ok(operation.updateOne.filter.$or[1].name);
    assert.ok(operation.updateOne.update.$setOnInsert.isSystem);
    assert.ok(operation.updateOne.update.$setOnInsert.isActive);
  }
});

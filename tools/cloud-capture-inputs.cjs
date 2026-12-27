// Both the recorder and verifier must invalidate evidence on the same inputs.
module.exports = [
  'tools/cloud-capture-inputs.cjs', 'tools/capture-cloud-descent.cjs', 'src/data/flight-scenes.js',
  ...[
    'clouds/index', 'clouds/sampling', 'clouds/weather', 'clouds/cirrus', 'clouds/composite',
    'earth-cloud-model', 'earth-middle-clouds', 'earth-convective-clouds', 'earth-orbital-clouds',
    'earth-transfer-sky', 'earth-sky-resolution', 'earth-flight-ground', 'earth-moon-view',
    'entry-view', 'earth-flight-motion', 'earth-wing-wakes', 'earth-boost', 'planet-approach', 'earth-free-flight',
  ].map(name => 'src/scene/' + name + '.js'),
];

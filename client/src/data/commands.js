const commands = [
  { cmd: '//wand', desc: 'Get the selection wand tool' },
  { cmd: '//pos1', desc: 'Set position 1 at your location' },
  { cmd: '//pos2', desc: 'Set position 2 at your location' },
  { cmd: '//schem load <name>', desc: 'Load a schematic file by name' },
  { cmd: '//paste', desc: 'Paste the loaded schematic at your position' },
  { cmd: '//undo', desc: 'Undo the last operation' },
  { cmd: '//copy', desc: 'Copy your selection to clipboard' },
  { cmd: '//schem save <name>', desc: 'Save your clipboard as a schematic' },
];

export default commands;

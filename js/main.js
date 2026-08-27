/**
 * main.js
 * Phaser 3 game configuration and entry point.
 */
const game = new Phaser.Game({
  type:            Phaser.AUTO,
  width:           1024,
  height:          640,
  backgroundColor: '#0b0820',
  parent:          'game-container',

  scale: {
    mode:            Phaser.Scale.FIT,
    autoCenter:      Phaser.Scale.CENTER_BOTH,
    width:           1024,
    height:          640,
    min: { width: 480,  height: 300  },
    max: { width: 1920, height: 1200 },
  },

  scene: [BootScene, MenuScene, GameScene],

  // Disable audio (we use Web Audio API directly via SoundManager)
  audio: { disableWebAudio: false },

  // Anti-aliasing
  render: {
    antialias:        true,
    pixelArt:         false,
    roundPixels:      false,
    transparent:      false,
  },

  // Disable right-click context menu on canvas
  disableContextMenu: true,
});

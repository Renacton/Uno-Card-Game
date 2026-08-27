/**
 * BootScene.js
 * Preloads / generates all assets, then launches MenuScene.
 */
class BootScene extends Phaser.Scene {
  constructor() { super({ key: 'Boot' }); }

  preload() {
    // Nothing to load from server — all textures are procedurally generated
    this._createLoadingScreen();
  }

  create() {
    // Unlock audio context on first user gesture (handled in MenuScene)
    SoundManager.init();

    // Generate all card textures via Canvas 2D
    CardRenderer.createAllTextures(this);

    // Transition to menu
    this.scene.start('Menu');
  }

  _createLoadingScreen() {
    const { width, height } = this.scale;
    const cx = width / 2, cy = height / 2;

    // Background
    this.add.rectangle(cx, cy, width, height, 0x0b0820);

    // Logo text
    const logo = this.add.text(cx, cy - 40, 'UNO', {
      fontFamily: "'Arial Black', Arial, sans-serif",
      fontSize:   '96px',
      fontStyle:  'bold',
      color:      '#F5C518',
      stroke:     '#E8392A',
      strokeThickness: 10,
    }).setOrigin(0.5);

    this.add.text(cx, cy + 60, 'Loading…', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '20px',
      color:      'rgba(237,232,255,0.6)',
    }).setOrigin(0.5);

    // Pulse animation
    this.tweens.add({
      targets:    logo,
      scaleX:     1.06,
      scaleY:     1.06,
      duration:   600,
      yoyo:       true,
      repeat:     -1,
      ease:       'Sine.easeInOut',
    });
  }
}

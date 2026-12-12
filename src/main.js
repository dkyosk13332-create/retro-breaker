const WIDTH = 360;
const HEIGHT = 560;
const BALL_SPEED = 300;

const hud = {
  score: document.getElementById("score"),
  lives: document.getElementById("lives"),
  status: document.getElementById("status")
};

class BreakerScene extends Phaser.Scene {
  constructor() {
    super("BreakerScene");
    this.score = 0;
    this.lives = 3;
    this.launched = false;
    this.ended = false;
  }

  create() {
    // Reset the run state whenever the scene is restarted.
    this.score = 0;
    this.lives = 3;
    this.launched = false;
    this.ended = false;

    this.cameras.main.setBackgroundColor("#151a2d");
    this.drawBackground();
    this.physics.world.setBounds(0, 0, WIDTH, HEIGHT);
    this.physics.world.setBoundsCollision(true, true, true, false);

    this.paddle = this.add.rectangle(WIDTH / 2, 510, 76, 12, 0x78e6d0);
    this.physics.add.existing(this.paddle, true);

    this.ball = this.add.circle(WIDTH / 2, 494, 7, 0xffe28a);
    this.physics.add.existing(this.ball);
    this.ball.body.setCircle(7);
    this.ball.body.setCollideWorldBounds(true);
    this.ball.body.setBounce(1, 1);
    this.ball.body.onWorldBounds = true;

    this.bricks = this.physics.add.staticGroup();
    this.makeBricks();
    this.physics.add.collider(this.ball, this.paddle, this.hitPaddle, null, this);
    this.physics.add.collider(this.ball, this.bricks, this.hitBrick, null, this);

    this.physics.world.on("worldbounds", (body, up, down) => {
      if (body === this.ball.body && down) this.loseLife();
    });

    this.input.on("pointermove", pointer => this.movePaddle(pointer.x));
    // Move the paddle immediately on touch-down, including taps in the lower playfield.
    this.input.on("pointerdown", pointer => {
      this.movePaddle(pointer.x);
      this.startOrRestart();
    });
    this.input.keyboard.on("keydown-LEFT", () => this.movePaddle(this.paddle.x - 24));
    this.input.keyboard.on("keydown-RIGHT", () => this.movePaddle(this.paddle.x + 24));
    this.input.keyboard.on("keydown-SPACE", () => this.startOrRestart());

    this.ball.body.setVelocity(0, 0);
    this.updateHud();
    this.showStatus("TAP TO START");

    this.titleTexts = [
      this.add.text(WIDTH / 2, 285, "RETRO BREAKER", {
        fontFamily: "monospace", fontSize: "20px", fontStyle: "bold",
        color: "#f7d66a", stroke: "#a74465", strokeThickness: 3
      }).setOrigin(0.5).setDepth(5),
      this.add.text(WIDTH / 2, 312, "TAP / SPACE", {
        fontFamily: "monospace", fontSize: "11px", color: "#c3c9df",
        letterSpacing: 2
      }).setOrigin(0.5).setDepth(5)
    ];
  }

  drawBackground() {
    const g = this.add.graphics();
    g.lineStyle(1, 0x29314e, 0.55);
    for (let x = 0; x <= WIDTH; x += 24) g.lineBetween(x, 0, x, HEIGHT);
    for (let y = 0; y <= HEIGHT; y += 24) g.lineBetween(0, y, WIDTH, y);
    g.lineStyle(2, 0x414b70, 0.8);
    g.strokeRect(8, 8, WIDTH - 16, HEIGHT - 16);
  }

  makeBricks() {
    const colors = [0xf07878, 0xf7b267, 0xf7d66a, 0x78e6d0, 0x78a9f5, 0xb69cff];
    const cols = 7, rows = 6, brickW = 42, brickH = 17, gapX = 4, gapY = 7;
    const startX = (WIDTH - (cols * brickW + (cols - 1) * gapX)) / 2 + brickW / 2;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const brick = this.add.rectangle(
          startX + col * (brickW + gapX),
          74 + row * (brickH + gapY),
          brickW, brickH, colors[row]
        );
        brick.setStrokeStyle(2, 0x202743, 0.9);
        this.physics.add.existing(brick, true);
        this.bricks.add(brick);
      }
    }
  }

  movePaddle(x) {
    if (!this.paddle || this.ended) return;
    this.paddle.x = Phaser.Math.Clamp(x, 46, WIDTH - 46);
    this.paddle.body.updateFromGameObject();
    if (!this.launched) {
      this.ball.setPosition(this.paddle.x, this.paddle.y - 16);
      this.ball.body.reset(this.ball.x, this.ball.y);
    }
  }

  startOrRestart() {
    if (this.ended) {
      this.scene.restart();
      return;
    }
    if (this.launched) return;
    this.launched = true;
    this.ball.body.setVelocity(BALL_SPEED * 0.58, -BALL_SPEED * 0.81);
    this.showStatus("GOOD LUCK!");
    this.titleTexts.forEach(text => text.destroy());
  }

  hitPaddle(ball, paddle) {
    const offset = (ball.x - paddle.x) / 38;
    const angle = Phaser.Math.Clamp(offset, -0.88, 0.88);
    const velocity = new Phaser.Math.Vector2(Math.sin(angle), -Math.cos(angle)).scale(BALL_SPEED);
    ball.body.setVelocity(velocity.x, velocity.y);
  }

  hitBrick(ball, brick) {
    if (!brick.active) return;
    brick.destroy();
    this.score += 100;
    this.updateHud();
    if (this.bricks.countActive() === 0) {
      this.ended = true;
      this.ball.body.setVelocity(0, 0);
      this.showCenterMessage("STAGE CLEAR!", "TAP TO PLAY AGAIN");
      this.showStatus("STAGE CLEAR");
    }
  }

  loseLife() {
    if (this.ended || !this.launched) return;
    this.lives -= 1;
    this.updateHud();
    if (this.lives <= 0) {
      this.ended = true;
      this.ball.body.setVelocity(0, 0);
      this.showCenterMessage("GAME OVER", "TAP TO RETRY");
      this.showStatus("GAME OVER");
      return;
    }
    this.launched = false;
    this.ball.body.setVelocity(0, 0);
    this.paddle.x = WIDTH / 2;
    this.paddle.body.updateFromGameObject();
    this.ball.setPosition(this.paddle.x, this.paddle.y - 16);
    this.ball.body.reset(this.ball.x, this.ball.y);
    this.showStatus("TAP TO CONTINUE");
  }

  showCenterMessage(title, subtitle) {
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, 290, 94, 0x101323, 0.94)
      .setStrokeStyle(2, 0x78e6d0).setDepth(10);
    this.add.text(WIDTH / 2, HEIGHT / 2 - 13, title, {
      fontFamily: "monospace", fontSize: "22px", fontStyle: "bold", color: "#f7d66a"
    }).setOrigin(0.5).setDepth(11);
    this.add.text(WIDTH / 2, HEIGHT / 2 + 18, subtitle, {
      fontFamily: "monospace", fontSize: "10px", color: "#c3c9df"
    }).setOrigin(0.5).setDepth(11);
  }

  updateHud() {
    hud.score.textContent = String(this.score).padStart(6, "0");
    hud.lives.textContent = String(this.lives);
  }

  showStatus(message) {
    hud.status.textContent = message;
  }

  update() {
    if (this.launched && !this.ended && this.ball.y > HEIGHT + 12) {
      this.loseLife();
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: "#151a2d",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: "arcade", arcade: { debug: false } },
  input: { activePointers: 2 },
  scene: [BreakerScene]
});
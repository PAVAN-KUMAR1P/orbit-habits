/** A value that moves like a weight on a spring. */
export class Spring {
  velocity = 0;
  constructor(
    public value: number,
    public target = value,
    private stiffness = 120,
    private damping = 12,
  ) {}

  step(dt: number) {
    this.velocity += ((this.target - this.value) * this.stiffness - this.velocity * this.damping) * dt;
    this.value += this.velocity * dt;
  }

  snap() {
    this.value = this.target;
    this.velocity = 0;
  }

  get isResting() {
    return Math.abs(this.target - this.value) < 0.002 && Math.abs(this.velocity) < 0.01;
  }
}

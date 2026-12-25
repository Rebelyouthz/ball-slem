/** Viscous flow along the line, measured from Vex's hand towards the anchor. */
export class LineBeads {
  phase = .21;
  speed = 0;

  reset() {
    this.phase=.21;
    this.speed=0;
  }

  update(dt:number, dy:number, length:number) {
    // Gravity projected onto the rope. Integrating drag exactly keeps the
    // change of direction smooth even when the frame rate varies.
    const span=Math.max(1,length);
    const terminal=185*Math.max(-1,Math.min(1,dy/span));
    const decay=Math.exp(-9*dt);
    const distance=terminal*dt+(this.speed-terminal)*(1-decay)/9;
    this.speed=terminal+(this.speed-terminal)*decay;
    this.phase+=distance/Math.max(64,span);
    this.phase-=Math.floor(this.phase);
  }
}

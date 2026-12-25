/** A winged skull stamped in gold. Local +X follows the returned shot. */
export function interestCoin(c: CanvasRenderingContext2D, angle: number, time: number) {
  c.save();
  c.rotate(angle);
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = '#351931';
  c.lineWidth = 1.5;
  const flap = .82 + .28 * Math.sin(time * 48);
  for (const dir of [-1, 1]) {
    c.save();
    c.scale(1, dir * flap);
    c.beginPath();
    c.moveTo(-2, 4);
    c.quadraticCurveTo(-9, 5, -14, 12);
    c.quadraticCurveTo(-7, 13, -5, 10);
    c.lineTo(-7, 13);
    c.quadraticCurveTo(0, 12, 1, 6);
    c.closePath();
    c.fillStyle = '#a4ffef';
    c.fill();
    c.stroke();
    c.restore();
  }
  // Keep the skull upright when the shot is sent back to the left.
  if (Math.cos(angle) < 0) c.rotate(Math.PI);
  const tilt = Math.sin(time * 32);
  c.scale(.83 + tilt * .17, 1);
  c.beginPath();
  c.arc(0, 0, 8, 0, Math.PI * 2);
  c.fillStyle = '#ffb720';
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(0, 0, 6.7, 3.6, 5.3);
  c.strokeStyle = '#ffffb9';
  c.stroke();
  c.beginPath();
  c.arc(0, 0, 5.7, 0, Math.PI * 2);
  c.fillStyle = '#a14b1a';
  c.fill();
  c.beginPath();
  c.arc(0, -.7, 4.1, 0, Math.PI * 2);
  c.fillStyle = '#fff7b2';
  c.fill();
  c.fillRect(-2.2, 2, 4.4, 2.5);
  c.strokeStyle = '#521b12';
  c.beginPath();
  c.moveTo(-2.8, -1.5); c.lineTo(-1.3, -.5);
  c.moveTo(2.8, -1.5); c.lineTo(1.3, -.5);
  c.stroke();
  c.restore();
}

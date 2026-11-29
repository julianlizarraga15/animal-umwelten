export class ControlInput {
  forward = 0;
  strafe = 0;
  lift = 0;
  lookYaw = 0;
  lookPitch = 0;
  private pluckQueued = false;
  private landQueued = false;
  private crouchToggleQueued = false;
  private outPulses = 0;
  private radialPulses = 0;

  pressForward(direction: 1 | -1): void {
    this.forward = direction;
    this.outPulses += direction;
  }

  releaseForward(direction: 1 | -1): void {
    if (this.forward === direction) this.forward = 0;
  }

  pressStrafe(direction: 1 | -1): void {
    this.strafe = direction;
    this.radialPulses += direction;
  }

  releaseStrafe(direction: 1 | -1): void {
    if (this.strafe === direction) this.strafe = 0;
  }

  setLift(value: number): void {
    this.lift = value;
  }

  addLook(yaw: number, pitch: number): void {
    this.lookYaw += yaw;
    this.lookPitch += pitch;
  }

  requestPluck(): void {
    this.pluckQueued = true;
  }

  requestLand(): void {
    this.landQueued = true;
  }

  requestCrouchToggle(): void {
    this.crouchToggleQueued = true;
  }

  consumeLook(): { yaw: number; pitch: number } {
    const look = { yaw: this.lookYaw, pitch: this.lookPitch };
    this.lookYaw = 0;
    this.lookPitch = 0;
    return look;
  }

  consumeOutPulses(): number {
    const pulses = this.outPulses;
    this.outPulses = 0;
    return pulses;
  }

  consumeRadialPulses(): number {
    const pulses = this.radialPulses;
    this.radialPulses = 0;
    return pulses;
  }

  consumePluck(): boolean {
    const queued = this.pluckQueued;
    this.pluckQueued = false;
    return queued;
  }

  consumeLand(): boolean {
    const queued = this.landQueued;
    this.landQueued = false;
    return queued;
  }

  consumeCrouchToggle(): boolean {
    const queued = this.crouchToggleQueued;
    this.crouchToggleQueued = false;
    return queued;
  }

  drainEdges(): void {
    this.consumeLook();
    this.consumePluck();
    this.consumeLand();
    this.consumeCrouchToggle();
    this.consumeOutPulses();
    this.consumeRadialPulses();
  }
}

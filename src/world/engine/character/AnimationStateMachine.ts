import { AnimationStateInput, AnimationStateOutput, LocomotionState } from './CharacterTypes';

const WALK_REF_SPEED = 2.2;
const RUN_REF_SPEED = 4.2;

/**
 * Deterministic locomotion animation state machine driven by actual physical
 * velocity and Jolt grounded state, with hysteresis to prevent state oscillation.
 */
export class AnimationStateMachine {
  private state: LocomotionState = 'idle';
  private airborneTime = 0;
  private landingTimer = 0;
  private transitionTimer = 0;

  public getState(): LocomotionState {
    return this.state;
  }

  public reset(): void {
    this.state = 'idle';
    this.airborneTime = 0;
    this.landingTimer = 0;
    this.transitionTimer = 0;
  }

  public update(input: AnimationStateInput): AnimationStateOutput {
    const { horizontalSpeed, grounded, isSprinting, dt } = input;
    const prevState = this.state;

    if (this.transitionTimer > 0) {
      this.transitionTimer = Math.max(0, this.transitionTimer - dt);
    }

    if (!grounded) {
      this.airborneTime += dt;
      if (this.airborneTime > 0.15) {
        this.state = 'airborne';
        this.landingTimer = 0;
      }
    } else {
      if (prevState === 'airborne') {
        this.state = 'landing';
        this.landingTimer = 0.16;
      } else if (this.landingTimer > 0) {
        this.landingTimer = Math.max(0, this.landingTimer - dt);
        if (this.landingTimer === 0) {
          this.state = horizontalSpeed > 0.2 ? 'walk' : 'idle';
        }
      } else {
        // Grounded locomotion with hysteresis bands
        switch (this.state) {
          case 'idle':
          case 'landing':
            if (horizontalSpeed > 2.6) {
              this.state = isSprinting && horizontalSpeed > 3.6 ? 'sprint' : 'run';
            } else if (horizontalSpeed > 0.2) {
              this.state = 'walk';
            } else {
              this.state = 'idle';
            }
            break;
          case 'walk':
            if (horizontalSpeed < 0.1) {
              this.state = 'idle';
            } else if (horizontalSpeed > 2.6) {
              this.state = isSprinting && horizontalSpeed > 3.6 ? 'sprint' : 'run';
            }
            break;
          case 'run':
            if (horizontalSpeed < 0.1) {
              this.state = 'idle';
            } else if (horizontalSpeed < 2.1) {
              this.state = 'walk';
            } else if (isSprinting && horizontalSpeed > 3.6) {
              this.state = 'sprint';
            }
            break;
          case 'sprint':
            if (horizontalSpeed < 0.1) {
              this.state = 'idle';
            } else if (horizontalSpeed < 2.1) {
              this.state = 'walk';
            } else if (!isSprinting || horizontalSpeed < 3.2) {
              this.state = 'run';
            }
            break;
          default:
            this.state = horizontalSpeed > 0.2 ? 'walk' : 'idle';
            break;
        }
      }
      this.airborneTime = 0;
    }

    const changed = this.state !== prevState;
    const crossfadeDuration =
      this.state === 'idle' && (prevState === 'run' || prevState === 'sprint')
        ? 0.22
        : this.state === 'sprint' || prevState === 'sprint'
          ? 0.15
          : 0.18;

    if (changed) {
      this.transitionTimer = crossfadeDuration;
    }

    let clipKey: 'idle' | 'walk' | 'run' = 'idle';
    let timeScale = 1.0;

    if (this.state === 'walk') {
      clipKey = 'walk';
      timeScale = Math.max(0.6, Math.min(1.45, horizontalSpeed / WALK_REF_SPEED));
    } else if (this.state === 'run') {
      clipKey = 'run';
      timeScale = Math.max(0.75, Math.min(1.25, horizontalSpeed / RUN_REF_SPEED));
    } else if (this.state === 'sprint') {
      clipKey = 'run';
      timeScale = Math.max(1.05, Math.min(1.45, horizontalSpeed / RUN_REF_SPEED));
    }

    return {
      state: this.state,
      clipKey,
      timeScale: parseFloat(timeScale.toFixed(2)),
      crossfadeDuration,
      isTransitioning: this.transitionTimer > 0,
    };
  }
}

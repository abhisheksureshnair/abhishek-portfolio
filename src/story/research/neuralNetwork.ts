export interface ToyNetworkParams {
  wHidden: [[number, number], [number, number], [number, number]];
  bHidden: [number, number, number];
  wOut: [number, number, number];
  bOut: number;
}

export interface ForwardPassResult {
  inputs: [number, number];
  hiddenPre: [number, number, number];
  hiddenAct: [number, number, number];
  outputPre: number;
  prediction: number;
}

export interface TrainStepResult {
  params: ToyNetworkParams;
  lossBefore: number;
  lossAfter: number;
  forwardAfter: ForwardPassResult;
}

export function createInitialNetworkParams(): ToyNetworkParams {
  return {
    wHidden: [
      [0.85, -0.45],
      [-0.6, 0.92],
      [0.52, 0.64],
    ],
    bHidden: [0.1, -0.15, 0.05],
    wOut: [0.78, -0.54, 0.68],
    bOut: -0.1,
  };
}

function stableSigmoid(x: number): number {
  const clamped = Math.min(Math.max(x, -40), 40);
  return 1 / (1 + Math.exp(-clamped));
}

/**
 * Educational 2 -> 3 -> 1 toy neural network forward pass using numerically
 * stable sigmoid activations.
 */
export function runForwardPass(
  inputs: [number, number],
  params: ToyNetworkParams
): ForwardPassResult {
  const x0 = Number.isFinite(inputs[0]) ? inputs[0] : 0;
  const x1 = Number.isFinite(inputs[1]) ? inputs[1] : 0;

  const hiddenPre: [number, number, number] = [0, 0, 0];
  const hiddenAct: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < 3; i++) {
    const z = params.wHidden[i][0] * x0 + params.wHidden[i][1] * x1 + params.bHidden[i];
    hiddenPre[i] = Number(z.toFixed(4));
    hiddenAct[i] = Number(stableSigmoid(z).toFixed(4));
  }

  const outputPre =
    params.wOut[0] * hiddenAct[0] +
    params.wOut[1] * hiddenAct[1] +
    params.wOut[2] * hiddenAct[2] +
    params.bOut;
  const prediction = stableSigmoid(outputPre);

  return {
    inputs: [x0, x1],
    hiddenPre,
    hiddenAct,
    outputPre: Number(outputPre.toFixed(4)),
    prediction: Number(prediction.toFixed(4)),
  };
}

/**
 * Performs one deterministic gradient-descent step on MSE loss 0.5 * (y_hat - target)^2.
 */
export function runTrainStep(
  inputs: [number, number],
  target: number,
  params: ToyNetworkParams,
  learningRate = 0.35
): TrainStepResult {
  const safeTarget = Math.min(Math.max(Number.isFinite(target) ? target : 0.5, 0), 1);
  const fwd = runForwardPass(inputs, params);
  const err = fwd.prediction - safeTarget;
  const lossBefore = Number((0.5 * err * err).toFixed(6));

  const dOut = err * fwd.prediction * (1 - fwd.prediction);

  const nextParams: ToyNetworkParams = {
    wHidden: [
      [...params.wHidden[0]],
      [...params.wHidden[1]],
      [...params.wHidden[2]],
    ],
    bHidden: [...params.bHidden] as [number, number, number],
    wOut: [...params.wOut] as [number, number, number],
    bOut: params.bOut - learningRate * dOut,
  };

  for (let i = 0; i < 3; i++) {
    const h = fwd.hiddenAct[i];
    const dHidden = dOut * params.wOut[i] * h * (1 - h);
    nextParams.wOut[i] = Number((params.wOut[i] - learningRate * dOut * h).toFixed(4));
    nextParams.wHidden[i][0] = Number(
      (params.wHidden[i][0] - learningRate * dHidden * fwd.inputs[0]).toFixed(4)
    );
    nextParams.wHidden[i][1] = Number(
      (params.wHidden[i][1] - learningRate * dHidden * fwd.inputs[1]).toFixed(4)
    );
    nextParams.bHidden[i] = Number((params.bHidden[i] - learningRate * dHidden).toFixed(4));
  }
  nextParams.bOut = Number(nextParams.bOut.toFixed(4));

  const forwardAfter = runForwardPass(inputs, nextParams);
  const errAfter = forwardAfter.prediction - safeTarget;
  const lossAfter = Number((0.5 * errAfter * errAfter).toFixed(6));

  return {
    params: nextParams,
    lossBefore,
    lossAfter,
    forwardAfter,
  };
}

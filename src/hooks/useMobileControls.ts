import { useCallback, useEffect, useRef, useState } from 'react';
import { SteeringMode } from '../game/types';

export type TiltPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function readTiltDegrees(e: DeviceOrientationEvent): number {
  const angle =
    typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number'
      ? screen.orientation.angle
      : typeof (window as unknown as { orientation?: number }).orientation === 'number'
      ? (window as unknown as { orientation: number }).orientation
      : 0;

  const beta = typeof e.beta === 'number' ? e.beta : 0;
  const gamma = typeof e.gamma === 'number' ? e.gamma : 0;

  // Map tilt roll axis correctly for both landscape orientations and portrait
  if (angle === 90) return beta;
  if (angle === -90 || angle === 270) return -beta;
  if (angle === 180) return -gamma;
  return gamma;
}

interface UseMobileControlsOptions {
  active: boolean;
  steeringMode: SteeringMode;
  sensitivity: number; // 0.6 .. 2.0
  onSteerChange: (analogSteer: number) => void;
}

export function useMobileControls({
  active,
  steeringMode,
  sensitivity,
  onSteerChange,
}: UseMobileControlsOptions) {
  const tiltEnabled = steeringMode === 'tilt' || steeringMode === 'combo';
  const [tiltSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'DeviceOrientationEvent' in window
  );
  const [tiltPermission, setTiltPermission] = useState<TiltPermissionState>(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      return 'unsupported';
    }
    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof ctor.requestPermission === 'function') {
      return 'prompt';
    }
    return 'granted';
  });
  const [tiltAngleDeg, setTiltAngleDeg] = useState(0);

  const zeroOffsetRef = useRef(0);
  const lastRawRef = useRef(0);
  const smoothedTiltRef = useRef(0);
  const lastUiEmitRef = useRef(0);
  const onSteerRef = useRef(onSteerChange);
  onSteerRef.current = onSteerChange;

  const requestTiltPermission = useCallback(async (): Promise<TiltPermissionState> => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setTiltPermission('unsupported');
      return 'unsupported';
    }
    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof ctor.requestPermission === 'function') {
      try {
        const res = await ctor.requestPermission();
        const state: TiltPermissionState = res === 'granted' ? 'granted' : 'denied';
        setTiltPermission(state);
        return state;
      } catch {
        setTiltPermission('denied');
        return 'denied';
      }
    }
    setTiltPermission('granted');
    return 'granted';
  }, []);

  const calibrateTilt = useCallback(() => {
    zeroOffsetRef.current = lastRawRef.current;
    smoothedTiltRef.current = 0;
    setTiltAngleDeg(0);
    onSteerRef.current(0);
  }, []);

  // Device orientation tilt listener
  useEffect(() => {
    if (!tiltEnabled || tiltPermission !== 'granted') {
      smoothedTiltRef.current = 0;
      setTiltAngleDeg(0);
      if (active) {
        onSteerRef.current(0);
      }
      return;
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      const raw = readTiltDegrees(e);
      lastRawRef.current = raw;

      const relative = raw - zeroOffsetRef.current;
      // Deadzone avoids jitter when holding the phone flat
      const deadzone = 2.2;
      let normalized = 0;
      if (Math.abs(relative) > deadzone) {
        const adj = relative - Math.sign(relative) * deadzone;
        const maxRange = 24 / Math.max(0.55, Math.min(2.2, sensitivity));
        normalized = Math.max(-1, Math.min(1, adj / maxRange));
        // Gentle response curve for finer lane-splitting near center
        normalized = Math.sign(normalized) * Math.pow(Math.abs(normalized), 1.15);
      }

      smoothedTiltRef.current = smoothedTiltRef.current * 0.62 + normalized * 0.38;

      if (active) {
        onSteerRef.current(smoothedTiltRef.current);
      }

      const now = performance.now();
      if (now - lastUiEmitRef.current > 65) {
        lastUiEmitRef.current = now;
        setTiltAngleDeg(Math.round(relative * 10) / 10);
      }
    };

    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      if (active) {
        onSteerRef.current(0);
      }
    };
  }, [active, tiltEnabled, tiltPermission, sensitivity]);

  // Reset analog steering immediately whenever gameplay pauses/ends
  useEffect(() => {
    if (!active) {
      onSteerRef.current(0);
    }
  }, [active]);

  // Swipe / drag steering helper state (bound to background touch layer in HudOverlay)
  const swipePointerIdRef = useRef<number | null>(null);
  const swipeStartXRef = useRef(0);
  const swipeValueRef = useRef(0);

  const handleSwipeStart = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (steeringMode !== 'swipe' || !active) return;
      if (swipePointerIdRef.current !== null) return;
      swipePointerIdRef.current = e.pointerId;
      swipeStartXRef.current = e.clientX;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    [steeringMode, active]
  );

  const handleSwipeMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (steeringMode !== 'swipe' || !active) return;
      if (swipePointerIdRef.current !== e.pointerId) return;
      const dx = e.clientX - swipeStartXRef.current;
      const span = Math.max(55, Math.min(130, window.innerWidth * 0.14)) / Math.max(0.6, sensitivity);
      const val = Math.max(-1, Math.min(1, dx / span));
      swipeValueRef.current = val;
      onSteerRef.current(val);
    },
    [steeringMode, active, sensitivity]
  );

  const handleSwipeEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (swipePointerIdRef.current !== e.pointerId) return;
    swipePointerIdRef.current = null;
    swipeValueRef.current = 0;
    onSteerRef.current(0);
  }, []);

  return {
    tiltSupported,
    tiltPermission,
    tiltAngleDeg,
    requestTiltPermission,
    calibrateTilt,
    swipeHandlers: {
      onPointerDown: handleSwipeStart,
      onPointerMove: handleSwipeMove,
      onPointerUp: handleSwipeEnd,
      onPointerCancel: handleSwipeEnd,
    },
  };
}

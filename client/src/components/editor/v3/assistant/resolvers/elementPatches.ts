import { unavailableResult, type ResultResolver } from './index';

/** Stub until US-AI-015 / US-EDIT-049 / US-EDIT-050 lands; renders "This isn't available yet". */
export const resolveElementPatches: ResultResolver = () => unavailableResult();

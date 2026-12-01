import { unavailableResult, type ResultResolver } from './index';

/** Stub until US-EDIT-048 lands; renders "This isn't available yet". */
export const resolveMakeVersion: ResultResolver = () => unavailableResult();

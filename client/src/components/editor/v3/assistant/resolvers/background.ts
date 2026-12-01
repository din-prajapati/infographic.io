import { unavailableResult, type ResultResolver } from './index';

/** Stub until US-EDIT-051 lands; renders "This isn't available yet". */
export const resolveBackground: ResultResolver = () => unavailableResult();

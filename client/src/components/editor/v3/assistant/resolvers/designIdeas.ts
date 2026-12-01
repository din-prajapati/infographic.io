import { unavailableResult, type ResultResolver } from './index';

/** Stub until US-EDIT-047 lands; renders "This isn't available yet". */
export const resolveDesignIdeas: ResultResolver = () => unavailableResult();

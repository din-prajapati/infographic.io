import { z } from 'zod';
import { ASSISTANT_ACTION_IDS, assistantActionArgsSchemas, type AssistantActionId } from '../assistant';
import openHouseFlyer from './open-house-flyer.skill.json';
import soldAnnouncement from './sold-announcement.skill.json';
import priceImproved from './price-improved.skill.json';
import freshLayouts from './fresh-layouts.skill.json';
import justListed from './just-listed.skill.json';

/**
 * M-EDIT-10 Skills, Phase A — a skill is a named recipe for ONE allowlisted action with preset args,
 * plus optional questions whose answers fill named args. Skills live as `*.skill.json` files here and
 * are validated at load; a skill can never name an action or arg the action schema would not accept.
 */
export const SKILL_ICONS = ['calendar', 'badge', 'tag', 'layout', 'sparkles', 'text', 'photo'] as const;
/** How the Skills panel groups skills (mockup K). */
export const SKILL_GROUPS = ['lifecycle', 'copy', 'quality', 'seasonal'] as const;
export type SkillGroup = (typeof SKILL_GROUPS)[number];
/**
 * US-EDIT-058 — what a skill does to the design, said before it runs. Every built-in skill today edits the open design
 * (a version keeps the same file); `creates-copy` is for skills that leave it untouched and make new designs.
 */
export const SKILL_EFFECTS = ['changes-design', 'creates-copy'] as const;
export type SkillEffect = (typeof SKILL_EFFECTS)[number];
export const SKILL_EFFECT_LABELS: Readonly<Record<SkillEffect | 'none', string>> = {
  'changes-design': 'Changes this design',
  'creates-copy': 'Creates a copy',
  none: 'Changes nothing',
};
export const skillInputSchema = z.object({
  arg: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,30}$/),
  label: z.string().trim().min(1).max(120),
  placeholder: z.string().max(120).optional(),
  options: z.array(z.string().trim().min(1).max(120)).max(4).optional(),
  required: z.boolean().default(false),
}).strict();
export const skillSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]{1,59}$/),
  name: z.string().trim().min(1).max(40),
  description: z.string().trim().min(1).max(120),
  icon: z.enum(SKILL_ICONS),
  group: z.enum(SKILL_GROUPS).default('lifecycle'),
  effect: z.enum(SKILL_EFFECTS),
  /** Recipe version, shown on results ("Skill: Open house · v1"). */
  version: z.number().int().min(1).default(1),
  steps: z.array(z.string().trim().min(1).max(80)).min(1).max(6),
  inputs: z.array(skillInputSchema).max(3),
  action: z.object({ actionId: z.enum(ASSISTANT_ACTION_IDS), args: z.record(z.unknown()) }).strict(),
}).strict().superRefine((skill, ctx) => {
  // Preset args alone, and with every input filled, must satisfy the action's own schema.
  const filled = { ...skill.action.args, ...Object.fromEntries(skill.inputs.map(input => [input.arg, input.options?.[0] ?? 'x'])) };
  for (const [label, args] of [['preset', skill.action.args], ['filled', filled]] as const) {
    if (!assistantActionArgsSchemas[skill.action.actionId].safeParse(args).success) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['action', 'args'], message: `${label} args do not fit ${skill.action.actionId}` });
    }
  }
});
export type Skill = z.infer<typeof skillSchema>;
/** What GET /assistant/skills returns: everything the / menu needs, never the action args. */
export type SkillSummary = Pick<Skill, 'id' | 'name' | 'description' | 'icon' | 'steps' | 'inputs' | 'effect'> & { actionId: AssistantActionId };

function load(raw: unknown[]): Skill[] {
  const skills = raw.map(entry => skillSchema.parse(entry));
  const ids = new Set<string>();
  for (const skill of skills) {
    if (ids.has(skill.id)) throw new Error(`Duplicate skill id ${skill.id}`);
    ids.add(skill.id);
  }
  return skills;
}

export const SKILLS: readonly Skill[] = load([justListed, openHouseFlyer, soldAnnouncement, priceImproved, freshLayouts]);
export const getSkill = (id: string): Skill | undefined => SKILLS.find(skill => skill.id === id);
export const summarizeSkill = ({ id, name, description, icon, steps, inputs, effect, action }: Skill): SkillSummary =>
  ({ id, name, description, icon, steps, inputs, effect, actionId: action.actionId });

/** Preset args plus answers for the skill's declared inputs only; undeclared answers are ignored. */
export function skillArgs(skill: Skill, inputs: Record<string, string> = {}): Record<string, unknown> {
  const answers = Object.fromEntries(skill.inputs.flatMap(input => {
    const value = inputs[input.arg]?.trim();
    return value ? [[input.arg, value.slice(0, 500)]] : [];
  }));
  return { ...skill.action.args, ...answers };
}
export const missingSkillInputs = (skill: Skill, inputs: Record<string, string> = {}) =>
  skill.inputs.filter(input => input.required && !inputs[input.arg]?.trim());

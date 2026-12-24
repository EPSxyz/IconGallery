// The causes people can filter by. A charity's causes are read from its name, mission
// and description, so new charities are sorted as soon as they are added. When none of those clearly
// says, the charity has no cause and is found by name or sport instead.

const RULES: [cause: string, words: RegExp][] = [
  ["Animals", /\banimals?\b/i],
  ["Children and youth", /\b(child(ren|hood)?|kids|youth|young people|teen(age)?s?|teenagers|boys|girls|students|p(a)?ediatric|middle-school|big brothers big sisters|make-a-wish)\b/i],
  ["Disability", /\b(disabilit(y|ies)|autism|down syndrome|spinal cord|special olympics|special hockey)\b/i],
  ["Education", /\b((?<!(nutrition|living|research,|awareness,) )educat\w+|scholarships?|(?<!financial )literacy|reading|preschools?|stem|higher education|(?<!(after|middle|elementary|back-to)[- ])schools?(?! (children|supplies))|college$)\b/im],
  ["Environment and water", /\b(climate|environment(al)? (protection|conservation)|conservation|clean water|water initiatives)\b/i],
  ["Families and housing", /\b((?<!low-income )famil(y|ies)|single[- ]parents?|homeless(ness)?|housing|shelter)\b(?! (foundation|medical)|'s)/i],
  ["Health", /\b((?<!mental )health(care|y|ier)?|wellness|cancer|medical|hospital(s|ized)?|patients?|disease|fibrosis|stroke|illness(es)?|sick|obesity|transplants?|chemical dependency|substance abuse|drugs|spinal cord)\b/i],
  ["Hunger", /\b(hunger|food|nutritious|(?<!fitness and )nutrition(?! education)|meals|feeding|kitchen)\b/i],
  ["Mental health", /\b(mental (health|wellness)|suicide)\b/i],
  ["Relief and human rights", /\b(disaster (relief|recovery)|humanitarian|emergency relief|refugees?|poverty|trafficking|global rights)\b/i],
  ["Sports and play", /\b((?<!outdoor )sports?|athletics?|baseball|basketball|soccer|tennis|golf|hockey|motorsport|skateparks?|places to play|opportunities to play|recreation(al)?|physical fitness|fitness|running programs|olympics)\b/i],
  ["Veterans and first responders", /\b(veterans?|service members|first responders|military)\b/i],
  ["Women and girls", /\b((?<!men and )women'?s?|girls'?)\b(?! clubs)/i],
];

export const CAUSES = RULES.map(([cause]) => cause);

export function causesOf(c: { name: string; mission_statement: string | null; description: string | null }): string[] {
  const text = [c.name, c.mission_statement, c.description]
    .filter(Boolean)
    .join("\n")
    .replace(/partners (including|such as)[^.\n]*/gi, ""); // a partner's name says nothing about this charity
  return RULES.filter(([, words]) => words.test(text)).map(([cause]) => cause);
}

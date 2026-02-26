// Scan .claude/skills/ for SKILL.md files and return autocomplete suggestions.

import * as fs from "fs";
import * as path from "path";
import type { Suggestion } from "./autocomplete";

interface SkillMeta {
  name: string;
  description: string;
  userInvocable: boolean;
}

/**
 * Parse YAML frontmatter from a SKILL.md file.
 * Extracts name, description, and user-invocable fields.
 */
function parseSkillFrontmatter(content: string): SkillMeta | null {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return null;

  const yaml = match[1];
  const name = yaml.match(/^name:\s*(.+)$/m)?.[1]?.trim();
  const descRaw = yaml.match(/^description:\s*(.+)$/m)?.[1]?.trim();
  const userInvocable = yaml.match(/^user-invocable:\s*(.+)$/m)?.[1]?.trim();

  if (!name || !descRaw) return null;

  // Strip surrounding quotes if present.
  const description = descRaw.replace(/^["']|["']$/g, "");

  return {
    name,
    description,
    userInvocable: userInvocable === "true",
  };
}

/**
 * Truncate a description to the first sentence (max 80 chars).
 */
function truncateDescription(desc: string): string {
  // Take first sentence.
  const firstSentence = desc.split(/\.\s/)[0];
  const text = firstSentence.endsWith(".") ? firstSentence.slice(0, -1) : firstSentence;
  if (text.length <= 80) return text;
  return text.slice(0, 77) + "...";
}

/**
 * Scan .claude/skills/ in the vault for user-invocable SKILL.md files.
 * Returns Suggestion[] for autocomplete.
 */
export function scanVaultSkills(vaultPath: string): Suggestion[] {
  const skillsDir = path.join(vaultPath, ".claude", "skills");

  if (!fs.existsSync(skillsDir)) return [];

  const suggestions: Suggestion[] = [];

  try {
    const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const skillFile = path.join(skillsDir, entry.name, "SKILL.md");
      if (!fs.existsSync(skillFile)) continue;

      try {
        const content = fs.readFileSync(skillFile, "utf-8");
        const meta = parseSkillFrontmatter(content);
        if (!meta || !meta.userInvocable) continue;

        suggestions.push({
          type: "command",
          value: `/${meta.name}`,
          label: `/${meta.name}`,
          description: truncateDescription(meta.description),
          icon: "zap",
        });
      } catch {
        // Skip unreadable skill files.
      }
    }
  } catch {
    // Skills directory not readable.
  }

  // Sort alphabetically by name.
  suggestions.sort((a, b) => a.value.localeCompare(b.value));

  return suggestions;
}

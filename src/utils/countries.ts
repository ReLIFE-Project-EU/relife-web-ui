interface CountryDefinition {
  code: string;
  displayName: string;
  aliases: string[];
}

const COUNTRY_DEFINITIONS: CountryDefinition[] = [
  {
    code: "AT",
    displayName: "Austria",
    aliases: [],
  },
  {
    code: "BE",
    displayName: "Belgium",
    aliases: [],
  },
  {
    code: "BG",
    displayName: "Bulgaria",
    aliases: [],
  },
  {
    code: "CY",
    displayName: "Cyprus",
    aliases: [],
  },
  {
    code: "CZ",
    displayName: "Czechia",
    aliases: ["Czech Republic"],
  },
  {
    code: "DE",
    displayName: "Germany",
    aliases: [],
  },
  {
    code: "DK",
    displayName: "Denmark",
    aliases: [],
  },
  {
    code: "EE",
    displayName: "Estonia",
    aliases: [],
  },
  {
    code: "ES",
    displayName: "Spain",
    aliases: [],
  },
  {
    code: "FI",
    displayName: "Finland",
    aliases: [],
  },
  {
    code: "FR",
    displayName: "France",
    aliases: [],
  },
  {
    code: "GR",
    displayName: "Greece",
    aliases: [],
  },
  {
    code: "HR",
    displayName: "Croatia",
    aliases: [],
  },
  {
    code: "HU",
    displayName: "Hungary",
    aliases: [],
  },
  {
    code: "IE",
    displayName: "Ireland",
    aliases: [],
  },
  {
    code: "IT",
    displayName: "Italy",
    aliases: [],
  },
  {
    code: "LT",
    displayName: "Lithuania",
    aliases: [],
  },
  {
    code: "LU",
    displayName: "Luxembourg",
    aliases: [],
  },
  {
    code: "LV",
    displayName: "Latvia",
    aliases: [],
  },
  {
    code: "MT",
    displayName: "Malta",
    aliases: [],
  },
  {
    code: "NL",
    displayName: "Netherlands",
    aliases: [],
  },
  {
    code: "PL",
    displayName: "Poland",
    aliases: [],
  },
  {
    code: "PT",
    displayName: "Portugal",
    aliases: [],
  },
  {
    code: "RO",
    displayName: "Romania",
    aliases: [],
  },
  {
    code: "SE",
    displayName: "Sweden",
    aliases: [],
  },
  {
    code: "SI",
    displayName: "Slovenia",
    aliases: [],
  },
  {
    code: "SK",
    displayName: "Slovakia",
    aliases: [],
  },
];

const COUNTRY_BY_CODE = new Map(
  COUNTRY_DEFINITIONS.map((country) => [country.code, country]),
);

const NAME_TO_CODE = new Map<string, string>();
for (const country of COUNTRY_DEFINITIONS) {
  NAME_TO_CODE.set(country.displayName.toLowerCase(), country.code);
  for (const alias of country.aliases) {
    NAME_TO_CODE.set(alias.toLowerCase(), country.code);
  }
}

export function getCountryCode(
  countryNameOrCode?: string | null,
): string | undefined {
  if (!countryNameOrCode) return undefined;

  const trimmed = countryNameOrCode.trim();
  if (!trimmed) return undefined;

  const upper = trimmed.toUpperCase();
  if (COUNTRY_BY_CODE.has(upper)) {
    return upper;
  }

  return NAME_TO_CODE.get(trimmed.toLowerCase());
}

export function getCountryDisplayName(
  countryNameOrCode?: string | null,
): string | undefined {
  const code = getCountryCode(countryNameOrCode);
  if (!code) return undefined;
  return COUNTRY_BY_CODE.get(code)?.displayName;
}

export function getCountryDisplayNameByCode(
  countryCode?: string | null,
): string | undefined {
  if (!countryCode) return undefined;
  return COUNTRY_BY_CODE.get(countryCode.toUpperCase())?.displayName;
}

export function normalizeCountryName(
  countryName?: string | null,
): string | undefined {
  const canonical = getCountryDisplayName(countryName);
  if (canonical) {
    return canonical;
  }

  const trimmed = countryName?.trim();
  return trimmed || undefined;
}

export function countryNamesEqual(
  left?: string | null,
  right?: string | null,
): boolean {
  if (!left || !right) return false;

  const leftCode = getCountryCode(left);
  const rightCode = getCountryCode(right);
  if (leftCode && rightCode) {
    return leftCode === rightCode;
  }

  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function getCountryFlag(
  countryNameOrCode?: string | null,
): string | undefined {
  const code = getCountryCode(countryNameOrCode);
  if (!code || !/^[A-Z]{2}$/.test(code)) {
    return undefined;
  }

  return (
    String.fromCodePoint(0x1f1e6 + code.codePointAt(0)! - 65) +
    String.fromCodePoint(0x1f1e6 + code.codePointAt(1)! - 65)
  );
}

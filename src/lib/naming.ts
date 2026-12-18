export const kebab = (value: string) =>
	value
		.trim()
		.replace(/^@/, "")
		.replace(/[\s_]+/g, "-")
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.replace(/[^a-zA-Z0-9-/]/g, "")
		.toLowerCase()
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "");

export const titleCase = (value: string) =>
	kebab(value)
		.split("-")
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");

/** `@scope` for a package name, `scope` everywhere a bare word is wanted. */
export const scopeOf = (value: string) => `@${kebab(value)}`;

export const bareScope = (scope: string) => scope.replace(/^@/, "");

export const packageName = (scope: string, name: string) => (scope ? `${scope}/${name}` : name);

export const isValidName = (value: string) =>
	/^[a-z0-9][a-z0-9-]*$/.test(value) ? undefined : "Use lowercase letters, digits and dashes.";

// Déclarations robustes (install racine workspaces OU lockfile autonome du package).
declare module '*.css';
declare module '*.module.css' {
  const classes: Record<string, string>;
  export default classes;
}

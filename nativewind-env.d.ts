/// <reference types="nativewind/types" />

// Side-effect import of the Tailwind entry point in App.tsx.
declare module '*.css';

// Images bundled by Metro: an asset reference for <Image source>.
declare module '*.png' {
  const source: import('react-native').ImageSourcePropType;
  export default source;
}

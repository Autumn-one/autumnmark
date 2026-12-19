export const isPythonPath = (path?: string | null): boolean => !!path && /\.py$/i.test(path)

export function usesSourceView(file: { pathname?: string | null; readOnly?: boolean } | null | undefined, sourceMode: boolean) {
  return isPythonPath(file?.pathname) || (sourceMode && !file?.readOnly)
}

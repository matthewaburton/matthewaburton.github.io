// The site's version lives in VERSION at the root and nowhere else. Pages read it from
// here; the release workflow reads the file itself.
import raw from "../../VERSION?raw"

export const version = raw.trim()

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error(`VERSION must be x.y.z, found "${version}"`)
}

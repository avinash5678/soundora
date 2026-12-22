import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'
export default [...next,...ts,{rules:{"react-hooks/set-state-in-effect":"off","react-hooks/immutability":"off"}},{ignores:[".next/**","next-env.d.ts","playwright-report/**"]}]

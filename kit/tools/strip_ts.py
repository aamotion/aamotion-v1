#!/usr/bin/env python3
"""
Deterministic TypeScript type-stripper for toon.ts -> toonbase.js (aamotion Pro).
Used as automatic fallback by setup.sh when Node < 22.6 (no stripTypeScriptTypes).
"""
import re
import sys


def strip_ts(src: str) -> str:
    # 1. Remove multiline `export type X = { ... };` and `type X = ...;` declarations
    src = re.sub(
        r'^\s*(?:export\s+)?type\s+\w+\s*=\s*\{[\s\S]*?\};\s*$',
        '',
        src,
        flags=re.MULTILINE,
    )
    src = re.sub(
        r'^\s*(?:export\s+)?type\s+\w+\s*=\s*[\s\S]*?;\s*$',
        '',
        src,
        flags=re.MULTILINE,
    )
    src = re.sub(
        r'^\s*(?:export\s+)?interface\s+\w+\s*\{[\s\S]*?\}\s*$',
        '',
        src,
        flags=re.MULTILINE,
    )

    # 2. Remove `as const`, tuple `as [[...]][...]`, and `as Type` assertions
    src = re.sub(r'\s+as\s+\[\[[^)]+\]\]\[\]', '', src)
    src = re.sub(r'\s+as\s+(?:const|any|number|string|boolean|P2\[\]|P2|C3|Outfit|Build|CanvasRenderingContext2D|HTMLCanvasElement)\b', '', src)

    # 3. Remove variable type annotations: `const x: Type =` / `let x: Type =`
    type_atom = r'(?:Partial<\w+>|Record<[^<>]+>|Array<[^<>]+>|\[[^\]]+\]|Arm|Arms|Blob|Build|C3|CanvasLineCap|CanvasLineJoin|CanvasRenderingContext2D|Expr|EyeK|FrontOpts|HTMLCanvasElement|LegS|MouthK|Outfit|P2|Pen|Prop|SideOpts|number|string|boolean|void|any|null|undefined|unknown|object|\(\s*[^()]*?\s*\)\s*=>\s*\w+)'
    type_expr = rf'{type_atom}(?:\[\])*(?:\s*\|\s*{type_atom}(?:\[\])*)*'

    src = re.sub(
        rf'(\b(?:const|let|var)\s+\w+)\s*:\s*{type_expr}(\s*[=,;])',
        r'\1\2',
        src,
    )
    # Also handle comma-separated typed declarations like `const c: P2 = [...], out: P2[] = [];`
    # NEVER touch object literals (`{ ... , belt: null }`)
    def strip_decl_line(m):
        line = m.group(0)
        if '{' in line:
            return line
        return re.sub(rf'(,\s*\w+)\s*:\s*{type_expr}(?=\s*[=,;])', r'\1', line)
    src = re.sub(r'^\s*(?:export\s+)?(?:const|let|var)\s+.*$', strip_decl_line, src, flags=re.MULTILINE)

    # 4. Remove class property declarations `g: CanvasRenderingContext2D;` or `rot: [number, number, number] | null = null;`
    src = re.sub(
        rf'^(\s*(?:public|private|readonly)?\s*\w+)\??\s*:\s*{type_expr}\s*;\s*$',
        '',
        src,
        flags=re.MULTILINE,
    )
    src = re.sub(
        rf'^(\s*(?:public|private|readonly)?\s*\w+)\??\s*:\s*{type_expr}(\s*=)',
        r'\1\2',
        src,
        flags=re.MULTILINE,
    )

    # 5. Remove function / arrow return type annotations: `): Type =>` and `): Type {`
    src = re.sub(
        rf'(\))\s*:\s*{type_expr}(\s*(?:=>|\{{))',
        r'\1\2',
        src,
    )

    # 5b. Strip function-typed parameters like `fn: () => void` or `cb: (x: number) => void`
    src = re.sub(
        rf'(\b\w+)\??\s*:\s*\([^()]*\)\s*=>\s*{type_expr}',
        r'\1',
        src,
    )

    # 6. Remove parameter type annotations inside `(...)`
    # Handle `param?: Type`, `param: Type = val`, `param: Type`, and union/literal types like `"round" | "butt"`
    ext_type = rf'(?:{type_expr}|"[^"]*")(?:\s*\|\s*(?:{type_expr}|"[^"]*"))*'
    def clean_params(m):
        inner = m.group(1)
        if '?' in inner and ':' in inner and not re.search(r'\w\?:', inner):
            return m.group(0)
        cleaned = re.sub(
            rf'(\b\w+)\??\s*:\s*{ext_type}(?=\s*(?:[,)=]|$))',
            r'\1',
            inner,
        )
        return f'({cleaned})'

    for _ in range(4):
        src = re.sub(r'\(([^()]*)\)', clean_params, src)

    # 7. Strip `public `/`private `/`readonly ` in constructor params if any
    src = re.sub(r'\b(?:public|private|readonly)\s+(\w+)', r'\1', src)

    # 8. Clean up non-null assertions like `ctx!`
    src = re.sub(r'(\w+)!(?!=)(?=[\s,;:)\].])', r'\1', src)

    return src


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print('Usage: python3 strip_ts.py <input.ts> <output.js>')
        sys.exit(1)
    src_text = open(sys.argv[1], 'r', encoding='utf-8').read()
    out_text = strip_ts(src_text)
    with open(sys.argv[2], 'w', encoding='utf-8') as f:
        f.write(out_text)
    print(f'Stripped {sys.argv[1]} -> {sys.argv[2]} ({len(out_text)} bytes)')

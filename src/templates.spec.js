import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Todos os .vue de src. */
const vues = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? vues(p) : p.endsWith('.vue') ? [p] : []
})

describe('templates dos componentes', () => {
  // <template> sem v-if, v-for nem slot dentro de outro vira <template> do HTML: o navegador não mostra nada dele
  it('nenhum <template> sem diretiva dentro do template do componente', () => {
    const achados = vues(join(__dirname)).flatMap((f) => readFileSync(f, 'utf8').split('\n')
      .map((l, i) => [l, i + 1]).filter(([l]) => /^\s+<template>\s*$/.test(l)).map(([, n]) => `${f}:${n}`))
    expect(achados).toEqual([])
  })
})

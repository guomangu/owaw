import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { confirmAction } from '../src/cms/studio/confirm-action'
import { FormField } from '../src/cms/studio/form-field'
import { buildPlusGroups } from '../src/cms/studio/plus-menu'

describe('studio-helpers-v2 (confirmAction, FormField, plus-menu)', () => {
  const origConfirm = window.confirm

  afterEach(() => {
    window.confirm = origConfirm
  })

  it('confirmAction exécute le callback uniquement si confirmé', () => {
    const onConfirm = vi.fn()
    window.confirm = vi.fn(() => false)
    confirmAction('Titre', 'Message ?', onConfirm)
    expect(onConfirm).not.toHaveBeenCalled()

    window.confirm = vi.fn(() => true)
    confirmAction('Titre', 'Message ?', onConfirm)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('FormField affiche un label permanent et la micro-aide', () => {
    render(
      <FormField
        label="Nom de domaine"
        hint="Sans https://"
        value="blog.fr"
        onChangeText={() => {}}
      />,
    )
    expect(screen.getByText('Nom de domaine')).toBeTruthy()
    expect(screen.getByText('Sans https://')).toBeTruthy()
    expect(screen.getByLabelText('Nom de domaine')).toBeTruthy()
  })

  it('buildPlusGroups regroupe les ateliers secondaires sans doublon', () => {
    const groups = buildPlusGroups('demo')
    expect(groups.length).toBeGreaterThanOrEqual(3)
    const routes = groups.flatMap((g) => g.items.map((i) => i.route))
    expect(new Set(routes).size).toBe(routes.length)
  })
})

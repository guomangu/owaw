import { z } from 'zod'
import type { FieldDef } from './registry.types.js'
import type { ComponentDef } from './component.types.js'
import { validateRichtextAst } from '../richtext/richtext-validate.js'
import { componentShape, type ValidatorField } from './field-validator-helpers.js'

const rules = (field: ValidatorField): Record<string, unknown> => field.validationRules ?? {}
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

function scalarValidator(field: ValidatorField, components?: Map<string, ComponentDef>, depth = 0): z.ZodType {
  const r = rules(field)
  switch (field.fieldType) {
    case 'string':
    case 'text': {
      let s = z.string()
      if (num(r.minLength) !== undefined) s = s.min(num(r.minLength)!)
      if (num(r.maxLength) !== undefined) s = s.max(num(r.maxLength)!)
      if (typeof r.pattern === 'string') s = s.regex(new RegExp(r.pattern))
      return s
    }
    case 'number': {
      let n = z.number()
      if (num(r.min) !== undefined) n = n.min(num(r.min)!)
      if (num(r.max) !== undefined) n = n.max(num(r.max)!)
      return n
    }
    case 'decimal': {
      let n = z.number()
      if (num(r.min) !== undefined) n = n.min(num(r.min)!)
      if (num(r.max) !== undefined) n = n.max(num(r.max)!)
      return n
    }
    case 'biginteger': return z.union([z.bigint(), z.string().regex(/^-?\d+$/)])
    case 'time': return z.string().regex(/^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/)
    case 'password':
    case 'color':
      return z.string()
    case 'integer': {
      let n = z.number().int()
      if (num(r.min) !== undefined) n = n.min(num(r.min)!)
      if (num(r.max) !== undefined) n = n.max(num(r.max)!)
      return n
    }
    case 'boolean':
      return z.boolean()
    case 'date':
      return z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format date attendu : YYYY-MM-DD.')
    case 'datetime':
      return z.iso.datetime({ message: 'Date ISO 8601 attendue.' })
    case 'email':
      return z.email('Adresse e-mail invalide.')
    case 'url':
      return z.string().regex(/^https?:\/\/.+/, 'URL http(s) attendue.')
    case 'slug':
      return z.string().regex(/^[a-z0-9-]+$/, 'Slug : minuscules, chiffres et tirets uniquement.')
    case 'enum': {
      const options = Array.isArray(r.options) ? r.options : []
      const values = Array.isArray(r.enumValues) ? r.enumValues.filter((v): v is string => typeof v === 'string') : options.map((o) => String((o as { value: unknown }).value))
      const base = values.length > 0 ? z.enum(values as [string, ...string[]]) : z.string()
      return r.multiple === true ? z.array(base) : base
    }
    case 'media': {
      const base = z.uuid('Identifiant m\u00e9dia (uuid) attendu.')
      return r.multiple === true ? z.array(base) : base
    }
    case 'taxonomy': return z.union([z.string(), z.array(z.string())])
    case 'geo_point':
      return z.object({
        lat: z.number().min(-90).max(90, 'Latitude WGS 84 hors bornes [-90, 90].'),
        lng: z.number().min(-180).max(180, 'Longitude WGS 84 hors bornes [-180, 180].'),
        label: z.string().max(256).optional(),
      })
    case 'richtext':
      return z.unknown().superRefine((v, ctx) => {
        for (const e of validateRichtextAst(v).errors) ctx.addIssue({ code: 'custom', message: e.message, path: e.path ? e.path.split('.') : [] })
      })
    case 'json':
      return z.unknown()
    case 'component': {
      const comp = components?.get(String(r.componentUid ?? ''))
      return comp ? z.object(componentShape(comp, components, 0)) : z.record(z.string(), z.unknown())
    }
    case 'blocks': {
      const comps = components && components.size > 0 ? [...components.values()] : null
      if (!comps || depth > 3) return z.array(z.looseObject({ _type: z.string() }))
      const options = comps.map((c) => z.object({ _type: z.literal(c.uid), ...componentShape(c, components, depth) }))
      const union = options.length === 1 ? options[0] : z.union(options as unknown as [z.ZodType, z.ZodType, ...z.ZodType[]])
      return z.array(union)
    }
    default:
      return z.unknown()
  }
}
/** Construit le validateur Zod v4 d'un champ. */
export function buildFieldValidator(field: ValidatorField, components?: Map<string, ComponentDef>, depth = 0): z.ZodType {
  if (field.fieldType === 'relation' || field.fieldType === 'computed') return z.unknown()
  if (depth > 3) return z.unknown()
  const base = scalarValidator(field, components, depth)
  return field.required ? base : base.optional()
}

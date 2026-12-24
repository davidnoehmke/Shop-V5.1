import { computed, defineComponent, h, reactive, type PropType } from 'vue'
import { advisorCopy, resolveAdvisorResult } from './resolve'
import type { AdvisorConfig } from './types'

export const LeaferAdvisor = defineComponent({
  name: 'LeaferAdvisor',
  props: {
    config: { type: Object as PropType<AdvisorConfig>, required: true },
    groupPrefix: { type: String, required: true },
    locale: { type: String, default: 'de' },
  },
  setup(props) {
    const answers = reactive<Record<string, string>>({})
    const copy = computed(() => advisorCopy(props.locale))
    const result = computed(() => resolveAdvisorResult(props.config, answers))

    return () =>
      h('div', { class: 'leafer-advisor__app' }, [
        h('p', { class: 'leafer-advisor__hint' }, copy.value.hint),
        ...props.config.questions.map((question) =>
          h('fieldset', { class: 'leafer-advisor__question' }, [
            h('legend', question.label),
            h(
              'div',
              { class: 'leafer-advisor__options' },
              question.options.map(([value, label]) => {
                const inputId = `${props.groupPrefix}-${question.id}-${value}`
                return h('label', { class: 'leafer-advisor__option', for: inputId }, [
                  h('input', {
                    id: inputId,
                    type: 'radio',
                    name: `${props.groupPrefix}-${question.id}`,
                    value,
                    checked: answers[question.id] === value,
                    onChange: () => {
                      answers[question.id] = value
                    },
                  }),
                  h('span', label),
                ])
              }),
            ),
          ]),
        ),
        result.value
          ? h('div', { class: 'leafer-advisor__result', role: 'status', 'aria-live': 'polite' }, [
              h('p', { class: 'leafer-advisor__result-lead' }, copy.value.resultLead),
              h('p', result.value.text),
              result.value.links.length
                ? [
                    h('p', { class: 'leafer-advisor__links-lead' }, copy.value.linksLead),
                    h(
                      'ul',
                      result.value.links.map(([href, label]) => h('li', [h('a', { href }, label)])),
                    ),
                  ]
                : null,
            ])
          : null,
      ])
  },
})

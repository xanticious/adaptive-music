const MESSAGE = 'Code comments are not allowed (LemmaScript //@ annotations are allowed).'

function isLemmaScriptComment(comment) {
  const value = comment.value.trim()
  return value.startsWith('@')
}

/** @type {import('eslint').ESLint.Plugin} */
export const noCodeCommentsPlugin = {
  rules: {
    disallow: {
      meta: {
        type: 'problem',
        docs: { description: 'Disallow comments except LemmaScript //@ lines' },
      },
      create(context) {
        const sourceCode = context.sourceCode
        return {
          Program() {
            for (const comment of sourceCode.getAllComments()) {
              if (isLemmaScriptComment(comment)) continue
              context.report({
                loc: comment.loc,
                message: MESSAGE,
              })
            }
          },
        }
      },
    },
  },
}

const noComment = {
  meta: {
    type: 'suggestion',
    docs: { description: 'disallow comments in code' },
    schema: [],
    messages: {
      comment:
        'Delete the comment. If it explains a choice, check the code is correct and fix it if not. If the code needs explaining, rewrite it so it does not. A reason or a shortcut goes on the ticket.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()
    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          if (comment.type === 'Shebang') continue
          context.report({ loc: comment.loc, messageId: 'comment' })
        }
      },
    }
  },
}

module.exports = { rules: { 'no-comment': noComment } }

/**
 * Rules.js
 * Pure functions for UNO game rule validation and effect resolution.
 */
const Rules = {

  /**
   * Check whether a card can legally be played on the current top card.
   * @param {object} card          - Card to play
   * @param {object} topCard       - Current discard top
   * @param {string} currentColor  - Active colour (may differ from topCard.color for wilds)
   * @returns {boolean}
   */
  canPlay(card, topCard, currentColor) {
    if (!card || !topCard) return false;

    // Wild cards can always be played
    if (card.color === 'wild') return true;

    // Match colour
    if (card.color === currentColor) return true;

    // Match value / type (e.g., skip on skip, '5' on '5')
    if (card.value === topCard.value) return true;

    return false;
  },

  /**
   * Resolve the effect of a played card.
   * Returns an effect descriptor — does NOT mutate state (GameState handles that).
   *
   * @param {object} card
   * @param {number} playerCount
   * @returns {{ skip: boolean, reverse: boolean, drawCount: number, needsColorPick: boolean }}
   */
  applyEffect(card, playerCount) {
    const effect = {
      skip:           false,
      reverse:        false,
      drawCount:      0,
      needsColorPick: false,
    };

    switch (card.value) {
      case 'skip':
        effect.skip = true;
        break;

      case 'reverse':
        if (playerCount === 2) {
          // In 2-player, reverse acts like skip
          effect.skip = true;
        } else {
          effect.reverse = true;
        }
        break;

      case 'draw2':
        effect.drawCount = 2;
        effect.skip      = true;
        break;

      case 'wild':
        effect.needsColorPick = true;
        break;

      case 'wild4':
        effect.drawCount      = 4;
        effect.skip           = true;
        effect.needsColorPick = true;
        break;

      default:
        break; // number card — no effect
    }

    return effect;
  },

  /**
   * Check if a player has any playable card.
   * @param {object[]} hand
   * @param {object}   topCard
   * @param {string}   currentColor
   * @returns {boolean}
   */
  hasPlayableCard(hand, topCard, currentColor) {
    return hand.some(c => this.canPlay(c, topCard, currentColor));
  },

  /**
   * Return whether a card is a wild type.
   */
  isWild(card) {
    return card.color === 'wild';
  },

  /**
   * Return whether a card is an action card (has a special effect).
   */
  isAction(card) {
    return ['skip', 'reverse', 'draw2', 'wild', 'wild4'].includes(card.value);
  },
};

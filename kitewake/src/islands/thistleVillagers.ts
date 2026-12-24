import { captainsCap, pigtails, pinnedBun, widebrimHat } from '../characters/headwear';
import type { PersonLook } from '../characters/PersonModel';
import { Villager } from '../characters/Villager';
import type { GameContext } from '../game/GameContext';
import type { Triple } from '../rendering/ModelBuilder';
import type { Choice, Line } from '../story/dialogue';

const MARO: PersonLook = {
  skin: '#c98d63',
  hair: '#f4ece6',
  coat: '#4a4f8c',
  trim: '#f2b03d',
  apron: '#f7e6c8',
  leggings: '#3d3452',
  boots: '#5b3a4b',
  headwear: pinnedBun,
  size: 1.12,
};

/** The lighthouse keeper, who always knows what should happen next. */
export class Maro extends Villager {
  constructor(game: GameContext, at: Triple, heading: number) {
    super(game, 'Maro', MARO, at, heading);
  }

  protected conversation(): Line[] {
    const { progress } = this.game;
    if (progress.isFinished) {
      return this.says(
        'Listen to that. Gulls. Rigging. Old Brine complaining. I had forgotten how loud the sea is.',
        'Go on, take Thimble out. No errands this time.',
      );
    }
    if (!progress.has('hook')) return this.introduction();
    if (!progress.has('bell')) {
      return this.says(
        'Up the path behind the blue-roofed house, then along the terrace. My weather bell is by the lighthouse.',
        'Tap to swing. Hold the swing to gather a spin. And roll late, Tansy, not early. A dodge at the last instant leaves them wide open.',
      );
    }
    if (progress.allLampsLit) {
      return this.says(
        'Three lamps! The wall in the north is thinning. Whatever is in there has never once been answered back.',
        'Go and be loud.',
      );
    }
    return this.directions();
  }

  private introduction(): Line[] {
    const lines = this.says(
      'There you are, Tansy. Hush a moment. Hear that? No? That is the trouble.',
      'Last night a great bell with no clapper came up out of the north, and where it swung, sound went out like a candle. The gulls. The surf. Then all four lamps.',
      'Lamps are not only for ships. They keep the sea awake. Three must burn before the Hush itself can be reached.',
      'You are the only apprentice I have, so you will have to be the best one. Take my boathook.',
      'Its creatures are up on the terrace. Knock some sense into them, then look by the lighthouse for my weather bell. The Hush could not carry it off. It still rings, you see.',
    );
    lines[lines.length - 1].then = () => this.game.story.giveLoot('hook');
    return lines;
  }

  private directions(): Line[] {
    return this.says(
      'Thimble is at the dock. She goes where the kite pulls: with the wind she flies, against it she crawls. So ring the bell and bring the wind around.',
      'East, the Cinder Stair, where the lamp ember fell into the old kiln. West, Mill Reach. South, the Mirror Shoals.',
      this.game.progress.has('flare')
        ? 'You found the flare caster. Good. The lantern on the Shoals has wanted lighting for years.'
        : 'I would start east. There is a flare caster in that kiln, and the Shoals will want one.',
    );
  }
}

const ODDO: PersonLook = {
  skin: '#f0b894',
  hair: '#c25a3a',
  coat: '#2c8c8c',
  trim: '#f7e6c8',
  apron: '#f2b03d',
  leggings: '#5b3a4b',
  boots: '#2d3568',
  bearded: true,
  headwear: widebrimHat,
  size: 1.2,
};

/** The shopkeeper. Everything honestly found. */
export class Oddo extends Villager {
  constructor(game: GameContext, at: Triple, heading: number) {
    super(game, 'Oddo', ODDO, at, heading);
  }

  protected conversation(): Line[] {
    const stock = this.stock();
    if (stock.length === 0) {
      return this.says('You have cleaned me out. I may have to start selling the shelves.');
    }
    const [greeting] = this.says(
      'Oddo\u2019s Oddments! Everything washed ashore, everything honestly found. More flame for your lantern, more pull for your kite, more bite for that hook?',
    );
    greeting.choices = [...stock, { label: 'Just looking', choose: () => {} }];
    return [greeting];
  }

  private stock(): Choice[] {
    const { progress, story } = this.game;
    const stock: Choice[] = [];
    if (!progress.has('oilshop')) {
      stock.push({ label: 'Lamp oil flask, 30 shells', choose: () => story.buy(30, 'flask') });
    }
    if (!progress.has('sail')) {
      stock.push({ label: 'Silk kite, 45 shells', choose: () => story.buy(45, 'sail') });
    }
    if (!progress.has('brass')) {
      stock.push({ label: 'Brass hook tip, 60 shells', choose: () => story.buy(60, 'brass') });
    }
    return stock;
  }
}

const PELL: PersonLook = {
  skin: '#6e4430',
  hair: '#2a1a35',
  coat: '#d8513f',
  trim: '#ffe28a',
  leggings: '#2c8c8c',
  boots: '#f2b03d',
  headwear: pigtails,
  size: 0.82,
};

/** The kite maker, aged about nine. */
export class Pell extends Villager {
  constructor(game: GameContext, at: Triple, heading: number) {
    super(game, 'Pell', PELL, at, heading);
  }

  protected conversation(): Line[] {
    if (this.game.progress.has('kite')) {
      return this.says(
        'You have a KITE? A you-sized one? Jump, then keep holding on! And if you see gold rings on the ground, that is where the air goes up.',
      );
    }
    return this.says(
      'My biggest kite blew all the way to Mill Reach. It was big enough to lift a person. I know because it lifted me, a bit.',
      'The grass is full of shells, by the way. Hit the grass.',
    );
  }
}

const BRINE: PersonLook = {
  skin: '#d9a27c',
  hair: '#8f7f96',
  coat: '#6b5a78',
  trim: '#fff0c8',
  leggings: '#2d3568',
  boots: '#3d3452',
  bearded: true,
  headwear: captainsCap,
};

/** A retired captain who misses the noise. */
export class Brine extends Villager {
  constructor(game: GameContext, at: Triple, heading: number) {
    super(game, 'Brine', BRINE, at, heading);
  }

  protected conversation(): Line[] {
    if (this.game.progress.lampsLit > 0) {
      return this.says(
        'The water has its colour back. Some of it. I nearly smiled.',
        'Barrels are adrift out there. Sail straight through them, the shells float up.',
      );
    }
    return this.says(
      'Forty years at sea and I never minded the noise until it stopped.',
      'See the seeds in the air? They always tell the truth about the wind. Dark birds shaped like hats, though, are not birds.',
    );
  }
}

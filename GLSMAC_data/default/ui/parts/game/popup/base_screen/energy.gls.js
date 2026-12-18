const allocation = #include('../../../../../game/energy_allocation');

return {

	base: null,

	init: (p) => {
		this.game = p.game;
		this.player = p.game.get_player();
		this.frame_controls = [];

		p.ui.class('base-screen-energy-percentage-header').extend('base-screen-side-header').set({
			left: 131,
			width: 44,
		});

		p.ui.class('base-screen-energy-data-text').extend('base-screen-side-header-text').set({
			align: 'top left',
		});

		this.frame = p.body.panel({
			class: 'base-screen-side-middle-frame',
			align: 'top right',
			top: 350,
			right: 3,
			height: 89,
		});

		this.frame.panel({
			class: 'base-screen-header',
		})
			.text({
				class: 'base-screen-side-header-text',
				color: 'rgb(224,156,28)',
				text: 'ENERGY ALLOCATION',
			})
		;

		const c_economy = 'rgb(232,212,140)';
		const c_labs = 'rgb(216,224,235)';
		const c_psych = 'rgb(116,192,160)';

		const header_height = 19;
		const top_economy = 5;
		const top_labs = 26;
		const top_psych = 47;

		const left_value = 7;
		const left_bonus = 94;
		const left_total = 176;

		const rows = [
			{ top: top_economy, category: 'economy' },
			{ top: top_labs, category: 'labs' },
			{ top: top_psych, category: 'psych' },
		];
		for (row of rows) {
			for (delta of [0 - allocation.step, allocation.step]) {
				const category = row.category;
				const change = delta;
				const button = this.frame.button({
					class: 'game-popup-button',
					align: 'top left',
					top: row.top + header_height,
					left: delta < 0 ? 178 : 204,
					width: 24,
					height: 19,
					text: delta < 0 ? '-' : '+',
				});
				button.on('click', (e) => {
					this.change_allocation(category, change);
					return true;
				});
				this.frame_controls :+ button;
			}
		}

		this.frame.panel({
			class: 'base-screen-side-header',
			top: top_economy + header_height,
		})
			.text({
				class: 'base-screen-side-header-text',
				color: c_economy,
				text: 'ECONOMY',
			})
		;

		this.frame.panel({
			class: 'base-screen-side-header',
			top: top_labs + header_height,
		})
			.text({
				class: 'base-screen-side-header-text',
				color: c_labs,
				text: 'LABS',
			})
		;

		this.frame.panel({
			class: 'base-screen-side-header',
			top: top_psych + header_height,
		})
			.text({
				class: 'base-screen-side-header-text',
				color: c_psych,
				text: 'PSYCH',
			})
		;

		const body = this.frame.panel({
			class: 'base-screen-body',
			align: 'bottom right',
			width: 304,
			height: 62,
		}).area({
			align: 'center',
			width: 200,
		});

		for (top of [top_economy, top_labs, top_psych]) {
			body.text({
				class: 'base-screen-frame-info-text',
				top: top,
				left: 32,
				text: 'ENERGY +',
			});
			body.text({
				class: 'base-screen-frame-info-text',
				top: top,
				left: 120,
				text: 'BONUS =',
			});
		}

		const frame = this.frame;
		this.labels = {
			economy: {
				percentage: frame.panel({
					class: 'base-screen-energy-percentage-header',
					top: top_economy + header_height,
				}).text({
					class: 'base-screen-side-header-text',
					color: c_economy,
				}),
				value: body.text({
					class: 'base-screen-energy-data-text',
					top: top_economy,
					left: left_value,
					color: c_economy,
				}),
				bonus: body.text({
					class: 'base-screen-energy-data-text',
					top: top_economy,
					left: left_bonus,
					color: c_economy,
				}),
				total: body.text({
					class: 'base-screen-energy-data-text',
					top: top_economy,
					left: left_total,
					color: c_economy,
				}),
			},
			labs: {
				percentage: frame.panel({
					class: 'base-screen-energy-percentage-header',
					top: top_labs + header_height,
				}).text({
					class: 'base-screen-side-header-text',
					color: c_labs,
				}),
				value: body.text({
					class: 'base-screen-energy-data-text',
					top: top_labs,
					left: left_value,
					color: c_labs,
				}),
				bonus: body.text({
					class: 'base-screen-energy-data-text',
					top: top_labs,
					left: left_bonus,
					color: c_labs,
				}),
				total: body.text({
					class: 'base-screen-energy-data-text',
					top: top_labs,
					left: left_total,
					color: c_labs,
				}),
			},
			psych: {
				percentage: frame.panel({
					class: 'base-screen-energy-percentage-header',
					top: top_psych + header_height,
				}).text({
					class: 'base-screen-side-header-text',
					color: c_psych,
				}),
				value: body.text({
					class: 'base-screen-energy-data-text',
					top: top_psych,
					left: left_value,
					color: c_psych,
				}),
				bonus: body.text({
					class: 'base-screen-energy-data-text',
					top: top_psych,
					left: left_bonus,
					color: c_psych,
				}),
				total: body.text({
					class: 'base-screen-energy-data-text',
					top: top_psych,
					left: left_total,
					color: c_psych,
				}),
			},
		};

		this.frame.listen(this.player, 'value_update', (e) => {
			if (this.base != null && this.base.get_owner().id == this.player.id) {
				for (category in allocation.keys) {
					if (e.key == allocation.keys[category]) {
						this.refresh();
						break;
					}
				}
			}
		});
		return this.frame;
	},

	_pad: (value) => {
		return #pad(#to_string(value), 'left', 3, ' ');
	},

	change_allocation: (category, delta) => {
		const player = this.player;
		const current = allocation.get_percents(player);
		// Saves made before the ten-point rule can contain intermediate shares.
		const step = #to_float(allocation.step);
		const economy = #round(current.economy / step) * allocation.step;
		let labs = #round(current.labs / step) * allocation.step;
		if (economy + labs > 100) {
			labs = 100 - economy;
		}
		const next = { player: player, economy: economy, labs: labs, psych: 100 - economy - labs };
		next[category] = next[category] + delta;
		// Alien Crossfire's Social Engineering sliders with all three allocation bars unlocked.
		const transfer_order = {
			economy: delta < 0 ? ['psych', 'labs'] : ['labs', 'psych'],
			labs: ['economy', 'psych'],
			psych: ['labs', 'economy'],
		};
		for (other of transfer_order[category]) {
			const other_share = next[other] - delta;
			if (other_share >= 0 && other_share <= 100) {
				next[other] = other_share;
				if (!#is_defined(allocation.get_error(next))) {
					this.game.event('set_energy_allocation', next);
				}
				return;
			}
		}
	},

	set: (base) => {
		this.base = base;
		const own_base = base.get_owner().id == this.player.id;
		for (button of this.frame_controls) {
			if (own_base) {
				button.show();
			} else {
				button.hide();
			}
		}
		this.refresh();
	},

	refresh: () => {
		const data = this.game.get('f_base_get_energy_allocation')(this.base);
		for (type in data) {
			const d = data[type];
			const l = this.labels[type];
			l.percentage.text = this._pad(#round(d.allocation * 100.0)) + '%';
			l.value.text = this._pad(d.value);
			l.bonus.text = this._pad(d.bonus);
			l.total.text = this._pad(d.value + d.bonus);
		}
	},

};

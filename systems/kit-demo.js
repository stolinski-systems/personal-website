// Brain explorer for systems/proto-kit.html.
// Every part on the drawing is a real <button>; pressing one fills the panel
// beside it. Text is set with textContent only, nothing here is markup.
(function () {
  const stage = document.getElementById('brain');
  if (!stage) return;
  const tag = document.getElementById('btag');
  const title = document.getElementById('btitle');
  const body = document.getElementById('bbody');
  const callWrap = document.getElementById('bcallwrap');
  const call = document.getElementById('bcall');

  const motor = n => ({
    tag: 'MOTOR PORT · ' + n,
    title: 'Port ' + n + ': a motor port',
    body: 'Ports 0 to 3 drive motors. Each one is a 6P6C jack (the same style of plug as a phone line), so it only goes in one way and clicks when it is in. Two motor driver chips behind these ports supply the current.',
    call: 'Older boards could brown out and reset when a motor went from full forward to full reverse. The firmware now caps throttle at 90% to prevent that.'
  });
  const sensor = n => ({
    tag: 'SENSOR PORT · ' + n,
    title: 'Port ' + n + ': a sensor port',
    body: 'Ports 4 to 7 are for sensors. They use the same 6P6C jack as the motor ports, so there is only one kind of cable in the box.',
    call: 'Students unplug and rewire things, and they should. So every model we design has to leave room for a plug (and a finger) in front of every port, whether it is wired or not.'
  });
  const keyOther = k => ({
    tag: 'BUTTON ' + k,
    title: 'Button ' + k,
    body: 'B, C and D are for the student. A program can check whether button ' + k + ' is pressed with one block, so the robot can be controlled without a laptop attached.',
    call: 'Buttons and lights are picked by name on a block. There is nothing to set up first, which is one less thing for a first-time teacher to get right.'
  });

  const PARTS = {
    m0: motor(0), m1: motor(1), m2: motor(2), m3: motor(3),
    s4: sensor(4), s5: sensor(5), s6: sensor(6), s7: sensor(7),
    ka: {
      tag: 'BUTTON A',
      title: 'Button A: the start button',
      body: 'Press A and the program runs. Press it again after each change you send.',
      call: 'There is one way to start a program on every robot. A teacher only has to remember "press A."'
    },
    kb: keyOther('B'), kc: keyOther('C'), kd: keyOther('D'),
    leds: {
      tag: 'LIGHTS',
      title: 'Two status lights, L1 and L2',
      body: 'Two small lights on top. A student program can switch them on, off, or flash them with a block.',
      call: 'Lights are a simple way to debug. "Turn L1 on when the loop starts" shows a student where their program is without reading any output.'
    },
    mcu: {
      tag: 'INSIDE THE CASE',
      title: 'The RP2040 microcontroller',
      body: 'The board is built around an RP2040, and it runs CircuitPython. The Python a student sees in the code view is the Python that runs here.',
      call: 'CircuitPython is real Python, so students can keep using the same language after they move past blocks.'
    },
    drv: {
      tag: 'INSIDE THE CASE',
      title: 'Two motor driver chips',
      body: 'Two TI DRV8833 driver chips turn the brain\'s small signals into the current the motors need. Between them they cover the four motor ports.',
      call: 'Each DRV8833 drives two motors, so two chips give every motor port its own channel.'
    },
    usb: {
      tag: 'USB',
      title: 'USB: how a program gets on the robot',
      body: 'Plug the brain into a computer and it shows up as a USB drive. "Send to Brain" in the app writes the program file onto it. On an iPad, our iOS app does the sending.',
      call: 'Every school computer already knows what a USB drive is, so there are no drivers to install and nothing to pair. We want as few steps as possible between writing code and seeing the robot move.'
    },
    pwr: {
      tag: 'POWER',
      title: 'Battery input',
      body: 'The 9 to 12 V battery pack plugs in here and mounts on the robot like any other part.',
      call: 'The input has reverse-polarity protection, because in a classroom a plug will eventually go in the wrong way.'
    }
  };

  const buttons = Array.from(stage.querySelectorAll('.b-part'));
  const pick = btn => {
    const p = PARTS[btn.dataset.part];
    if (!p) return;
    buttons.forEach(b => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
    tag.textContent = p.tag;
    title.textContent = p.title;
    body.textContent = p.body;
    call.textContent = p.call;
    callWrap.hidden = false;
  };
  buttons.forEach(b => b.addEventListener('click', () => pick(b)));
})();

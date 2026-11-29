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
    body: 'Ports 0 to 3 drive motors. Each one is a 6P6C jack, the same kind of plug as an old phone handset cord: it only goes in one way and it clicks when it is in. Two motor driver chips behind these ports do the heavy lifting.',
    call: 'Older boards browned out when a motor slammed from full forward to full reverse, and the brain could reset. So the firmware caps throttle at 90%. Students never notice the last 10%. They would notice a robot that reboots.'
  });
  const sensor = n => ({
    tag: 'SENSOR PORT · ' + n,
    title: 'Port ' + n + ': a sensor port',
    body: 'Ports 4 to 7 are for sensors. Same 6P6C jack as the motor ports, so there is one kind of cable in the box, not two.',
    call: 'Students rewire. They unplug things to see what happens, and they should. So it is a team rule that every model we design leaves room for a plug, and a finger, in front of every port, wired or not.'
  });
  const keyOther = k => ({
    tag: 'BUTTON ' + k,
    title: 'Button ' + k,
    body: 'B, C and D belong to the student. A program can ask "is button ' + k + ' pressed?" with a single block, so a robot can take orders without a laptop attached.',
    call: 'Buttons and lights are picked on a block by name. There is nothing to set up first, which is one less thing a first-time teacher has to get right.'
  });

  const PARTS = {
    m0: motor(0), m1: motor(1), m2: motor(2), m3: motor(3),
    s4: sensor(4), s5: sensor(5), s6: sensor(6), s7: sensor(7),
    ka: {
      tag: 'BUTTON A',
      title: 'Button A: the start button',
      body: 'Press A and the program runs. Press it again after every change you send. It is the one button a first lesson needs.',
      call: 'One way to start, every time, on every robot. A teacher only has to remember "press A," and the class can remind each other.'
    },
    kb: keyOther('B'), kc: keyOther('C'), kd: keyOther('D'),
    leds: {
      tag: 'LIGHTS',
      title: 'Two status lights, L1 and L2',
      body: 'Two small lights on top. A student program can switch them on, off, or flash them with a block.',
      call: 'Lights are the cheapest debugger there is. "Turn L1 on when the loop starts" tells a student where their program is without reading a single line of output.'
    },
    mcu: {
      tag: 'INSIDE THE CASE',
      title: 'The RP2040 microcontroller',
      body: 'The board is built around an RP2040, and it runs CircuitPython. The Python a student sees in the code view is the Python that runs here.',
      call: 'CircuitPython means the language on the robot is the language students can keep using later. Blocks are the on-ramp, not a dead end.'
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
      body: 'Plug the brain into a computer and it shows up as a USB drive. "Send to Brain" in the app writes the program file onto it. On an iPad, the team\'s iOS app does the sending.',
      call: 'A drive is something every school computer already understands. No driver installs, no IT ticket, no pairing ritual. The fewer steps between "done coding" and "robot moves," the more lessons actually finish.'
    },
    pwr: {
      tag: 'POWER',
      title: 'Battery input',
      body: 'The 9 to 12 V battery pack plugs in here and mounts on the robot like any other part.',
      call: 'Reverse-polarity protection on this input. In a classroom, a plug will eventually go in wrong. The board should survive that, not the lesson plan.'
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

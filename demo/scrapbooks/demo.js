const slider = document.querySelector('#width');
const examples = document.querySelector('#examples');
const output = document.querySelector('output');
let preferredWidth = slider.valueAsNumber;

function resize() {
  const available = Math.floor(document.querySelector('header').getBoundingClientRect().width);
  slider.min = Math.min(240, available);
  slider.max = available;
  slider.value = preferredWidth;
  examples.style.width = slider.value + 'px';
  output.value = slider.value + ' px';
}

slider.addEventListener('input', () => {
  preferredWidth = slider.valueAsNumber;
  resize();
});
new ResizeObserver(resize).observe(document.querySelector('header'));
resize();

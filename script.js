// TODO: подробно обьяснять как выбирается точка для построения оболочки, отмечать красным или зеленым вошла она или нет,
// добавить вывод координат для удобства, отметить точки от p0 до pn, добавить возможность выбора кол-ва точек и кнопку сброса,
// добавить красивое оформление, можно добавить более подробные обьяснения алгоритма или примеры, если пользователю непонятно



// создаем канвас (место, куда движок рендерит сцену)
const canvas = document.getElementById("renderCanvas");
// создаем движок для отрисовки графики
const engine = new BABYLON.Engine(canvas, true);
// создаем сцену
const scene = new BABYLON.Scene(engine);
// создаем камеру и добавляем возможность управлять ей
const camera = new BABYLON.ArcRotateCamera("camera", Math.PI / 2, Math.PI / 2.5, 50, new BABYLON.Vector3(0, 0, 0), scene);
camera.attachControl(canvas, true);
// создаем свет
const light = new BABYLON.HemisphericLight("light", new BABYLON.Vector3(0, 1, 0), scene);

// ссылка на элемент описания шагов справа
const stepText = document.getElementById("stepInfo");

// функция задержки (чтобы можно было делать анимацию пошагово)
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

// функция, создающая случайные точки
function getPoints(amount) {
  let pnts = [];
  for (let i = 0; i < amount; i++) {
    pnts.push({x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30});
  }
  return pnts;
}

// создаем массив с сгенерированными точками
const points = getPoints(15);

// массив для хранения сфер
let spheres = [];
// массив для хранения векторов (чтобы потом удалить)
let angleLines = [];

// функция, вычисляющая угол наклона точки
function polarAngle(p0, p1) {
  return Math.atan2(p1.y - p0.y, p1.x - p0.x);
}

// функция, проверяющая направление поворота тройки точек
function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

// глобальные переменные для пошагового алгоритма
let step = 0;
let p0, sorted, stack = [], hull;

// функция для вывода текста текущего шага
function showStep(text) {
  stepText.textContent = "Шаг " + step + ": " + text;
}

// создаем сферы для всех точек
for (let i = 0; i < points.length; i++) {
  let sphere = BABYLON.MeshBuilder.CreateSphere("sphere" + i, {segments: 16, diameter: 1}, scene);
  sphere.position = new BABYLON.Vector3(points[i].x, points[i].y, 0);
  spheres.push(sphere);
}

// пошаговый алгоритм
function nextStep() {
  step++;

  if (step === 1) {
    // 1) ищем p0 (самая нижняя точка, а если таких несколько - то самая левая)
    let minY = points[0].y;
    let p = points[0];
    for (let i = 1; i < points.length; i++) {
      if (points[i].y < minY || (points[i].y === minY && points[i].x < p.x)) {
        minY = points[i].y;
        p = points[i];
      }
    }
    p0 = p;
    // подсветим p0 красным
    let minIndex = points.indexOf(p0);
    const redMat = new BABYLON.StandardMaterial("redMat", scene);
    redMat.diffuseColor = BABYLON.Color3.Red();
    spheres[minIndex].material = redMat;
    showStep("Находим самую нижнюю точку p₀, если таких точек несколько — выбираем самую левую.");
  }

  else if (step === 2) {
    // 2) сортируем остальные точки по углу
    sorted = points.filter(p => p !== p0).sort((a, b) => {
      let angA = polarAngle(p0, a), angB = polarAngle(p0, b);
      if (angA === angB) {
        let dA = (a.x - p0.x)**2 + (a.y - p0.y)**2;
        let dB = (b.x - p0.x)**2 + (b.y - p0.y)**2;
        return dA - dB;
      }
      return angA - angB;
    });

    // рисуем линии (векторы) от p₀ ко всем точкам
    angleLines.forEach(l => l.dispose());
    angleLines = [];
    for (let pt of sorted) {
      let line = BABYLON.MeshBuilder.CreateLines("line", {
        points: [
          new BABYLON.Vector3(p0.x, p0.y, 0),
          new BABYLON.Vector3(pt.x, pt.y, 0)
        ]
      }, scene);
      line.color = BABYLON.Color3.Blue();
      angleLines.push(line);
    }

    showStep("Сортируем остальные точки по углу относительно p₀. Синие линии показывают направление углов.");
  }

  else if (step === 3) {
    // перед следующим шагом удаляем все синие линии (векторы)
    angleLines.forEach(l => l.dispose());
    angleLines = [];

    // 3) создаем стек из первых трёх точек
    stack = [p0, sorted[0], sorted[1]];
    drawHull(stack);
    showStep("Добавляем первые три точки в стек (начало оболочки).");
  }

  else if (step > 3 && step < 3 + sorted.length) {
    // 4) пошаговое построение оболочки
    let i = step - 2;
    if (i < sorted.length) {
      let p = sorted[i];
      let top = stack[stack.length - 1];
      let nextToTop = stack[stack.length - 2];
      while (stack.length >= 2 && cross(nextToTop, top, p) <= 0) {
        stack.pop();
        top = stack[stack.length - 1];
        nextToTop = stack[stack.length - 2];
      }
      stack.push(p);
      drawHull(stack);
      showStep("Строим вектор через две предыдущие точки. В том случае, если текущая точка находится слева от прямой, то добавляем точку в оболочку, если справа от прямой, то убираем из оболочки.");
    }
  }

  else {
    // 5) финальное соединение — полная оболочка
    drawHull([...stack, p0]);
    showStep("Соединяем точки — выпуклая оболочка построена!");
  }
}

// вспомогательная функция для отрисовки текущей оболочки
function drawHull(arr) {
  if (hull) hull.dispose();
  let pts = arr.map(p => new BABYLON.Vector3(p.x, p.y, 0));
  hull = BABYLON.MeshBuilder.CreateLines("hull", {points: pts}, scene);
  hull.color = BABYLON.Color3.Green();
}

// обработчик кнопки
document.getElementById("nextBtn").onclick = nextStep;

// рендер
engine.runRenderLoop(() => { scene.render(); });
window.addEventListener("resize", () => { engine.resize(); });


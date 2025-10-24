import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { fileURLToPath } from "url";
import fs from "fs";
import path from "path";
import { triggerAsyncId } from "async_hooks";
import axios from "axios";
import readline from "readline/promises";
import { stdin, stdout } from "process";




const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Tipos
type LD = {
id: number
filmName: string
rotationType: 'CAV' | 'CLV',
region: string,
lengthMinutes: number,
videoFormat: 'NTSC' | 'PAL'
}

// Ruta del "archivo base de datos"
const DATA_PATH = path.join(__dirname, "data", "LaserDiscs.json");

const readData = (): LD[] => {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
      fs.writeFileSync(DATA_PATH, "[]", "utf-8");
    }

    const data = fs.readFileSync(DATA_PATH, "utf-8");
    return JSON.parse(data) as LD[];
  } catch (err) {
    console.error("Error leyendo la base de datos:", err);
    return [];
  }
};

const writeData = (data: LD[]): void => {
  try {
    fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Error guardando la base de datos:", err);
  }
};

// --- "Base de datos" inicial ---
//let teams: Team[] = readData();
let discos: LD[] = readData();

// --- Express setup ---
const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

// --- Función de validación ---
const validateLDsData = (data: any): string | number | null => {
  if (!data) return "No se ha proporcionado ningún cuerpo de solicitud.";

  const { filmName, rotationType, region, lengthMinutes,videoFormat } = data;

  if (typeof filmName !== "string" || filmName.trim().length <= 0)
    return "El nombre debe ser una cadena con al menos 1 caracter.";
  if (rotationType != "CAV" && rotationType != "CLV" )
    return "El Tipo de Rotacion introducido es inexistente";
  if (typeof region !== "string" || region.trim().length <= 0)
    return "La region debe ser una cadena con al menos 1 caracter.";
  if (typeof lengthMinutes !== "number" || lengthMinutes <= 0)
    return "La Duracion en minutos debe ser un numero mayor a cero";
  if (videoFormat != "NTSC" && videoFormat != "PAL"  )
    return "El videoFormat introducido es inexistente.";
  return null;
};

// --- Middleware de error genérico ---
const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error("Error detectado:", err.message);
  res.status(500).json({ error: "Error interno del servidor", detail: err.message });
};

// --- Rutas ---
app.get("/", (req: Request, res: Response) => {
  res.send("Te has conectado correctamente.");
});

app.get("/id", (req: Request, res: Response) => {
  res.json(discos);
});

app.get("/id/:id", (req: Request, res: Response) => {
  const { id } = req.params;

  const disc = discos.find((p) => p.id === Number(id));
  return disc
    ? res.json(disc)
    : res.status(404).json({ error: "Disco no encontrado" });
});

app.post("/id", (req: Request, res: Response) => {
  try {
    const error = validateLDsData(req.body);
    if (error) return res.status(400).json({ error });

    const newDisc: LD = {
      id: Number(Date.now().toString()),
      ...req.body,
    };

    discos.push(newDisc);
    writeData(discos);

    res.status(201).json(newDisc);
  } catch (err: any) {
    res.status(500).json({ error: "Error al crear el Disco", detail: err.message });
  }
});

app.delete("/id/:id", (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const exists = discos.some((p) => p.id === Number(id));
    
    if (!exists)
      return res.status(404).json({ error: "Disco no encontrado" });

    discos = discos.filter((p) => p.id === Number(id));
    writeData(discos);

    res.json({ message: "Disco eliminado correctamente" });
  } catch (err: any) {
    res.status(500).json({ error: "Error al eliminar el equipo", detail: err.message });
  }
});

const getId = async () => {
 try {

    const res = await axios.get("http://localhost:3000/id");
    console.log("Datos recibidos:", res.data); // Asegúrate de que estás viendo los datos en la consola
    return res.data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      console.log("Axios error: " + err.message);
    } else {
      console.log("Error: " + err);
    }
  }
};
const postId = async (filmName: string, rotationType: string, region: string,lengthMinutes: number,videoFormat: string) => {
  try {
    const res = await axios.post("http://localhost:3000/id/", {
      filmName: filmName,
      rotationType: rotationType,
      region: region,
      lengthMinutes: lengthMinutes,
      videoFormat:videoFormat
    });

    console.log("Disco creado:", res.data);
    return res.data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      console.error("Axios error:", err.message);
      if (err.response) {
        console.error("Detalles:", err.response.data);
      }
    } else {
      console.error("Error:", err);
    }
  }
};

const deleteId = async (id: number) => {
  try {
    const res = await axios.delete(`http://localhost:3000/id/${id}`);
    console.log("Disco eliminado:", res.data);
    return res.data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      console.error("Axios error:", err.message);
      if (err.response) {
        console.error("Detalles:", err.response.data);
      }
    } else {
      console.error("Error:", err);
    }
  }
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const testApi = async () => {
  try {

    await delay(1000); // Espera 1 segundo

    console.log("Llamando a getId() inicial...");
    await getId();

    await delay(1000); // Espera otro segundo

    console.log("Llamando a postId()...");
    await postId("Citizen Kane ", "CAV", "United States", 90,"PAL");

    await delay(1000); // Espera otro segundo

    console.log("Llamando a getId()...");
    await getId();

    await delay(1000); // Espera otro segundo
    console.log("Llamando a deleteId() final...");



    const rl = readline.createInterface({ input: stdin, output: stdout });

    const userInput = await rl.question("Introduce el ID a eliminar: ");
    const id = Number(userInput);
    await deleteId(id);
    rl.close();
    console.log("Test completado correctamente");
  } catch (err) {
    console.error("Error en testApi:", err);
  }
};

// Middleware final (ruta no encontrada)
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

// Middleware de error
app.use(errorHandler);

// --- Inicio del servidor ---
app.listen(port, () => {
  console.log(`🚀 Server started at http://localhost:${port}`);
});

await delay(1000);

setTimeout(() => {
  testApi();

}, 1000);




import express from "express";
import dotenv from "dotenv";
import cors from "cors";
dotenv.config();

// Importando o DataSource do TypeORM
const app = express();

//Middleware para receber requisições no formato JSON
app.use(express.json());
app.use(cors());

//Importando os controladores das rotas
import AuthController from "./controllers/AuthController";
import SituationsController from "./controllers/SituationsController";
import ProductCategoriesController from "./controllers/ProductCategoriesController";
import ProductSituationsController from "./controllers/ProductSituationsController";
import ProductsController from "./controllers/ProductsController";
import TestConnectionController from "./controllers/TestConnectionController";
import UsersController from "./controllers/UsersController";


//Rota para autenticação de usuários
app.use("/", AuthController)
app.use("/", SituationsController);
app.use("/", ProductCategoriesController);
app.use("/", ProductSituationsController);
app.use("/", ProductsController);
app.use("/", TestConnectionController);
app.use("/", UsersController);

//Iniciando o servidor na porta definida no arquivo .env
app.listen(process.env.PORT, () => {
    console.log(`iniciado na porta ${process.env.PORT}: http://localhost:${process.env.PORT}`);
});
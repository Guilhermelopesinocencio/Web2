import express, { Request, Response } from "express";
import { AuthService } from "../services/AuthService";


const router = express.Router();

router.post("/", async (req: Request, res: Response) => {
    try {

        const { email, password } = req.body;


        if (!email || !password) {
            return res.status(400).json({ message: "Email e senha são obrigatórios." });
        }



        //Criar uma instancia do seriço de autenticação
        const authService = new AuthService();

        //chamar o metodo de login para validar as credenciasi e obter os dados do usuario
        const userData = await authService.login(email, password);


        res.status(200).json({
            message: "Login realizado com sucesso",
            user: userData
        });

        return;

    } catch (error: any) {
        res.status(401).json({
            message: error.message || "Erro ao realizar login. Verifique suas credenciais e tente novamente.",
        });
        return;
    }


});

export default router;
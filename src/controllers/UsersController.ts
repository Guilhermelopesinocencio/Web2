import express, { Request, Response } from "express";
import { AppDataSource } from "../data-source";
import { User } from "../entity/Users";
import { PaginationServices } from "../services/PaginationServices";
import * as yup from "yup";
import { Not } from "typeorm";
import bcrypt from "bcryptjs";
import { Situation } from "../entity/Situations";
import { verifyToken } from "../middlewares/authMiddleware";

const router = express.Router();

// Rota GET para listar todos os usuários com paginação
router.get("/users", verifyToken, async (req: Request, res: Response) => {
    try {
        const userRepository = AppDataSource.getRepository(User);

        // Receber o número da página e definir página 1 como padrão
        const page = Number(req.query.page) || 1;

        // Definir o limite de registros por página
        const limite = Number(req.query.limit) || 10;

        // Chamar o serviço de paginação para obter os dados paginados
        const result = await PaginationServices.paginate(userRepository, page, limite, { id: "DESC" });

        res.status(200).json(result);
        return;

    } catch (error) {
        res.status(500).json({
            message: "Erro ao buscar usuários!",
        });
        return;
    }
});

// Rota GET para visualizar um usuário específico
router.get("/users/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const userRepository = AppDataSource.getRepository(User);

        // Buscar o usuário pelo ID, já carregando a situação
        const user = await userRepository.findOne({
            where: { id: parseInt(id as string) },
            relations: {
                situation: true,
            },
        });

        if (!user) {
            res.status(404).json({
                message: "Usuário não encontrado!",
            });
            return;
        }

        res.status(200).json(user);
        return;

    } catch (error) {
        res.status(500).json({
            message: "Erro ao buscar usuário!",
        });
        return;
    }
});

// Rota POST para criar um novo usuário
router.post("/users", verifyToken, async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const schema = yup.object().shape({
            name: yup.string()
                .trim()
                .required("O nome é obrigatório!")
                .min(3, "O nome deve ter no mínimo 3 caracteres!"),
            email: yup.string()
                .trim()
                .email("O email deve ser válido!")
                .required("O email é obrigatório!"),
            password: yup.string()
                .required("A senha é obrigatória!")
                .min(6, "A senha deve ter no mínimo 6 caracteres!"),
            situation: yup.number()
                .required("A situação é obrigatória!"),
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        const userRepository = AppDataSource.getRepository(User);
        const situationRepository = AppDataSource.getRepository(Situation);

        // Verificar se o email já está cadastrado
        const existingUser = await userRepository.findOne({
            where: { email: validatedData.email },
        });

        if (existingUser) {
            res.status(400).json({
                message: "Já existe um usuário cadastrado com esse email!",
            });
            return;
        }

        //validatedData.password = await bcrypt.hash(validatedData.password, 10);


        // Verificar se a situação informada existe
        const situation = await situationRepository.findOneBy({ id: validatedData.situation });

        if (!situation) {
            res.status(400).json({
                message: "A situação informada não existe!",
            });
            return;
        }

        // Gerar o hash da senha
        //const passwordHash = await bcrypt.hash(validatedData.password, 10);

        const newUser = userRepository.create({
            name: validatedData.name,
            email: validatedData.email,
            password: validatedData.password,
            situation: situation,
        });

        await userRepository.save(newUser);

        // Não devolver a senha na resposta
        const { password, ...userWithoutPassword } = newUser;

        res.status(201).json({
            message: "Usuário criado com sucesso!",
            user: userWithoutPassword,
        });
        return;

    } catch (error) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        console.log(error);
        res.status(500).json({
            message: "Erro ao criar usuário!",
        });
        return;
    }
});


router.put("/users-password/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const data = req.body;

        const schema = yup.object().shape({
            password: yup.string()
                .required("A senha é obrigatória!")
                .min(6, "A senha deve ter no mínimo 6 caracteres!"),
        });

        const validatedData = await schema.validate(data, { abortEarly: false });

        const userRepository = AppDataSource.getRepository(User);

        const user = await userRepository.findOneBy({ id: parseInt(id as string) });

        if (!user) {
            res.status(404).json({
                message: "Usuário não encontrado!",
            });
            return;
        }

        //data.password = await bcrypt.hash(validatedData.password, 10);

        userRepository.merge(user, data);

        const updatedUser = await userRepository.save(user);

        res.status(200).json({
            message: "Senha atualizada com sucesso!",
            user: updatedUser,
        });

    } catch (error) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        res.status(500).json({
            message: "Erro ao atualizar senha!",
        });
    }
});



router.put("/users/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const data = req.body;

        const schema = yup.object().shape({
            name: yup.string()
                .trim()
                .required("O nome é obrigatório!")
                .min(3, "O nome deve ter no mínimo 3 caracteres!"),
            email: yup.string()
                .trim()
                .email("O email deve ser válido!")
                .required("O email é obrigatório!"),
            password: yup.string()
                .min(6, "A senha deve ter no mínimo 6 caracteres!"),
            situation: yup.number()
                .required("A situação é obrigatória!"),
        });

        const validatedData = await schema.validate(data, { abortEarly: false });

        const userRepository = AppDataSource.getRepository(User);
        const situationRepository = AppDataSource.getRepository(Situation);

        const userId = parseInt(id as string);

        // Verificar se o usuário existe
        const user = await userRepository.findOneBy({ id: userId });

        if (!user) {
            res.status(404).json({
                message: "Usuário não encontrado!",
            });
            return;
        }

        // Verificar se o email já está cadastrado para outro usuário
        const existingUser = await userRepository.findOne({
            where: {
                email: validatedData.email,
                id: Not(userId), // Excluir o usuário atual da verificação de duplicidade
            },
        });

        if (existingUser) {
            res.status(400).json({
                message: "Já existe um usuário cadastrado com esse email!",
            });
            return;
        }

        // Verificar se a situação informada existe
        const situation = await situationRepository.findOneBy({ id: validatedData.situation });

        if (!situation) {
            res.status(400).json({
                message: "A situação informada não existe!",
            });
            return;
        }

        // Montar os dados a atualizar
        const updateData: Partial<User> = {
            name: validatedData.name,
            email: validatedData.email,
            situation: situation,
        };

        // Só atualiza a senha se ela foi enviada
        //if (validatedData.password) {
        //updateData.password = await bcrypt.hash(validatedData.password, 10);
        //}

        userRepository.merge(user, updateData);

        const updatedUser = await userRepository.save(user);

        // Não devolver a senha na resposta
        const { password, ...userWithoutPassword } = updatedUser;

        res.status(200).json({
            message: "Usuário atualizado com sucesso!",
            user: userWithoutPassword,
        });
        return;

    } catch (error) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        console.log(error);
        res.status(500).json({
            message: "Erro ao atualizar usuário!",
        });
        return;
    }
});

router.delete("/users/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const userRepository = AppDataSource.getRepository(User);

        // Verificar se o usuário existe
        const user = await userRepository.findOneBy({ id: parseInt(id as string) });


        if (!user) {
            res.status(404).json({
                message: "Usuário não encontrado!",
            });
            return;
        }

        await userRepository.remove(user);

        res.status(200).json({
            message: "Usuário deletado com sucesso!",
        });


    } catch (error) {
        res.status(500).json({
            message: "Erro ao deletar usuário!",
        });
    }
});

export default router;
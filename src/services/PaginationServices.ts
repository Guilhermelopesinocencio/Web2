import { Repository, ObjectLiteral, FindOptionsOrder, FindOptionsRelations } from 'typeorm';

interface PaginationResult<T> {
    error: boolean;
    data: T[];
    currentPage: number;
    lastPage: number;
    totalItems: number;
}

export class PaginationServices {
    static async paginate<T extends ObjectLiteral>(
        repository: Repository<T>,
        page: number = 1,
        limite: number = 10,
        order: FindOptionsOrder<T> = {},
        relations?: FindOptionsRelations<T>,
    ): Promise<PaginationResult<T>> {

        // Proteções: página mínima 1 e limite entre 1 e 100
        const currentPage = Math.max(1, page);
        const take = Math.min(Math.max(1, limite), 100);

        const totalRecords = await repository.count();
        const lastPage = Math.ceil(totalRecords / take);

        if (currentPage > lastPage && lastPage > 0) {
            throw new Error(`Página Inválida. O total de páginas é ${lastPage}`);
        }

        const offset = (currentPage - 1) * take;

        const data = await repository.find({
            skip: offset,
            take: take,
            order: order,
            relations: relations,
        });

        return {
            error: false,
            data: data,
            currentPage: currentPage,
            lastPage: lastPage,
            totalItems: totalRecords,
        };
    }
}
export declare function generateQnA(userPrompt: string, file?: Blob): Promise<string | undefined>;
export declare function generateCloze(userPrompt: string, file?: Blob): Promise<string | undefined>;
export declare function imageOcclusionLink(filePath: string): Promise<{
    dimensions: {
        width: any;
        height: any;
    };
    polygons: string[];
}>;
//# sourceMappingURL=card-generation.d.ts.map